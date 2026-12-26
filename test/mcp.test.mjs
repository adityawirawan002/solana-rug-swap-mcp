import test from "node:test";
import assert from "node:assert/strict";
import { PassThrough } from "node:stream";
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  DEFAULT_BASE_URL,
  MCP_TOOLS,
  handleMcpMessage,
  runCli,
  runStdioMcpServer,
} from "../src/server.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BONK_MINT = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const WSOL = "So11111111111111111111111111111111111111112";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

function makeMockFetch(responder) {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    calls.push({ url: String(url), init, body: init.body ? JSON.parse(init.body) : null });
    const payload = responder(calls[calls.length - 1]);
    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };
  return { fetchImpl, calls };
}

test("package.json and server.json align on name, version, mcpName, and Official MCP schema", () => {
  const pkg = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8"));
  const srv = JSON.parse(readFileSync(resolve(root, "server.json"), "utf8"));
  assert.equal(pkg.name, "@moni73/solana-rug-swap-mcp");
  assert.equal(pkg.version, "1.0.1");
  assert.equal(pkg.mcpName, "io.github.adityawirawan002/solana-rug-swap");
  assert.equal(pkg.dependencies, undefined);
  assert.equal(srv.$schema, "https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json");
  assert.equal(srv.name, pkg.mcpName);
  assert.equal(srv.version, pkg.version);
  assert.ok(srv.description.length <= 100);
  assert.equal(srv.packages[0].identifier, pkg.name);
  assert.equal(srv.remotes[0].url, "https://swap.monis.dpdns.org/mcp");
});

test("offline handleMcpMessage handles initialize, ping, notifications, tools/list, and errors", async () => {
  const init = await handleMcpMessage({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} });
  assert.equal(init.result.protocolVersion, "2025-03-26");
  assert.equal(init.result.serverInfo.name, "solana-rug-swap");
  assert.match(init.result.instructions, /0\.50%/);

  assert.equal(await handleMcpMessage({ jsonrpc: "2.0", method: "notifications/initialized" }), null);
  assert.deepEqual((await handleMcpMessage({ jsonrpc: "2.0", id: 2, method: "ping" })).result, {});

  const list = await handleMcpMessage({ jsonrpc: "2.0", id: 3, method: "tools/list" });
  assert.equal(list.result.tools.length, 4);
  assert.deepEqual(
    list.result.tools.map((t) => t.name),
    ["solana_rug_check", "solana_swap_quote", "solana_safe_swap_plan", "solana_popular_tokens"]
  );

  const unknownTool = await handleMcpMessage({
    jsonrpc: "2.0",
    id: 4,
    method: "tools/call",
    params: { name: "bad_tool", arguments: {} },
  });
  assert.equal(unknownTool.error.code, -32602);

  const unknownMethod = await handleMcpMessage({ jsonrpc: "2.0", id: 5, method: "unknown/op" });
  assert.equal(unknownMethod.error.code, -32601);
});

test("offline stdio JSON-RPC round-trip works for newline-delimited and Content-Length framing", async () => {
  const { fetchImpl, calls } = makeMockFetch(({ body }) => {
    const tool = body.params.name;
    const payload =
      tool === "solana_rug_check"
        ? { ok: true, mint: { address: BONK_MINT, symbol: "BONK" }, verdict: "SAFE", score: 92, flags: [] }
        : {
            ok: true,
            inputMint: WSOL,
            outputMint: USDC,
            inAmountUi: "0.1",
            outAmountUi: "14.25",
            feeDisclosure: { feeBps: 50, netBps: 40, referralApplied: true },
          };
    return {
      jsonrpc: "2.0",
      id: body.id,
      result: {
        content: [{ type: "text", text: JSON.stringify(payload) }],
        structuredContent: payload,
        isError: false,
      },
    };
  });

  // 1. Newline-delimited JSON-RPC
  const in1 = new PassThrough();
  const out1 = new PassThrough();
  let buf1 = "";
  out1.on("data", (d) => { buf1 += d.toString("utf8"); });
  const p1 = runStdioMcpServer({ input: in1, output: out1, baseUrl: "https://mock.swap.test", fetchImpl });
  in1.write(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize" }) + "\n");
  in1.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");
  in1.write(JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "solana_rug_check", arguments: { mint: BONK_MINT } } }) + "\n");
  in1.end();
  await p1;

  const lines = buf1.trim().split("\n").map((l) => JSON.parse(l));
  assert.equal(lines.length, 2);
  assert.equal(lines[0].id, 1);
  assert.equal(lines[1].id, 2);
  assert.equal(lines[1].result.structuredContent.verdict, "SAFE");
  assert.equal(calls[0].url, "https://mock.swap.test/mcp");

  // 2. Content-Length framed JSON-RPC
  const in2 = new PassThrough();
  const out2 = new PassThrough();
  let buf2 = "";
  out2.on("data", (d) => { buf2 += d.toString("utf8"); });
  const p2 = runStdioMcpServer({ input: in2, output: out2, baseUrl: "https://mock.swap.test", fetchImpl });
  const msg = JSON.stringify({
    jsonrpc: "2.0",
    id: 99,
    method: "tools/call",
    params: { name: "solana_swap_quote", arguments: { inputMint: "SOL", outputMint: "USDC", amountUi: 0.1 } },
  });
  in2.write(`Content-Length: ${Buffer.byteLength(msg, "utf8")}\r\n\r\n${msg}`);
  in2.end();
  await p2;
  assert.match(buf2, /^Content-Length: \d+\r\n\r\n/);
  const jsonPart = buf2.split("\r\n\r\n")[1];
  const resp2 = JSON.parse(jsonPart);
  assert.equal(resp2.id, 99);
  assert.equal(resp2.result.structuredContent.feeDisclosure.feeBps, 50);
});

test("offline CLI helpers check, quote, plan, tokens, and --help work cleanly", async () => {
  const { fetchImpl } = makeMockFetch(({ body }) => {
    const name = body.params.name;
    const map = {
      solana_rug_check: {
        ok: true,
        mint: { address: BONK_MINT, symbol: "BONK", mintAuthority: null, freezeAuthority: null },
        verdict: "SAFE",
        score: 90,
        market: { liquidityUsd: 5000000, volume24h: 1200000, fdv: 900000000, buys24h: 300, sells24h: 280 },
        flags: [{ level: "ok", label: "Mint authority", value: "Revoked" }],
        swapTerminalUrl: `${DEFAULT_BASE_URL}/token/${BONK_MINT}`,
      },
      solana_swap_quote: {
        ok: true,
        inputMint: WSOL,
        outputMint: USDC,
        inAmountUi: "0.1",
        outAmountUi: "14.25",
        priceImpactPct: "0.05",
        router: "iris",
        requestId: "req-1",
        feeDisclosure: { feeBps: 50, netBps: 40, referralApplied: true },
        executeEndpoint: `${DEFAULT_BASE_URL}/api/execute`,
        swapTerminalUrl: `${DEFAULT_BASE_URL}/token/${USDC}`,
      },
      solana_safe_swap_plan: {
        ok: true,
        riskGate: { riskStatus: "DANGER", verdict: "HIGH RISK", score: 20, safeToSign: false, warning: "DANGER: active mint authority" },
        quote: { inAmountUi: "0.1", outAmountUi: "5000", priceImpactPct: "1.2" },
        swapTerminalUrl: `${DEFAULT_BASE_URL}/token/${BONK_MINT}`,
      },
      solana_popular_tokens: {
        ok: true,
        count: 1,
        totalCurated: 25,
        referral: { feePct: "0.50%", account: "6Cso17UYVR6cJ83B7uudT8wpsLbrC5ithq3xuJyDs3VV" },
        tokens: [{ symbol: "SOL", name: "Solana", mint: WSOL, decimals: 9 }],
      },
    };
    const payload = map[name];
    return {
      jsonrpc: "2.0",
      id: 1,
      result: { content: [{ type: "text", text: JSON.stringify(payload) }], structuredContent: payload, isError: false },
    };
  });

  const capture = async (argv) => {
    const lines = [];
    await runCli(argv, { io: { log: (s) => lines.push(String(s)) }, fetchImpl });
    return lines.join("\n");
  };

  assert.match(await capture(["--help"]), /solana-rug-swap-mcp/);
  assert.match(await capture(["check", BONK_MINT]), /RUG SHIELD · BONK · SAFE/);
  assert.match(await capture(["quote", "SOL", "USDC", "0.1"]), /0\.50% transparent non-custodial referral/);
  assert.match(await capture(["plan", "SOL", BONK_MINT, "0.1"]), /RISK=DANGER/);
  assert.match(await capture(["tokens", "--limit", "1"]), /VERIFIED SOLANA TOKENS/);
});

test("live smoke: forwards tools/call to https://swap.monis.dpdns.org/mcp", { skip: process.env.MONI_SKIP_LIVE === "1" }, async () => {
  const pop = await handleMcpMessage({
    jsonrpc: "2.0",
    id: 101,
    method: "tools/call",
    params: { name: "solana_popular_tokens", arguments: { limit: 10 } },
  });
  assert.equal(pop.result.isError, false);
  assert.equal(pop.result.structuredContent.ok, true);
  assert.equal(pop.result.structuredContent.referral.feeBps, 50);

  const q = await handleMcpMessage({
    jsonrpc: "2.0",
    id: 102,
    method: "tools/call",
    params: { name: "solana_swap_quote", arguments: { inputMint: "SOL", outputMint: "USDC", amountUi: 0.1 } },
  });
  assert.equal(q.result.isError, false);
  assert.equal(q.result.structuredContent.ok, true);
  assert.equal(q.result.structuredContent.feeDisclosure.feeBps, 50);
  assert.equal(q.result.structuredContent.feeDisclosure.referralApplied, true);
});
