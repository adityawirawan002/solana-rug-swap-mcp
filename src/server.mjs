/**
 * Zero-dependency Solana Rug-Shield & Jupiter Ultra V2 Swap MCP Server + CLI
 * Package: @moni73/solana-rug-swap-mcp
 * Remote API: https://swap.monis.dpdns.org
 *
 * 100% non-custodial. Transparent 0.50% Jupiter Ultra referral fee (40 bps moni-swap + 10 bps Jupiter).
 */
import { setDefaultAutoSelectFamilyAttemptTimeout } from "node:net";

if (typeof setDefaultAutoSelectFamilyAttemptTimeout === "function") {
  try {
    setDefaultAutoSelectFamilyAttemptTimeout(5000);
  } catch {
    /* ignore if already unsupported in older runtimes */
  }
}

export const VERSION = "1.0.2";
export const DEFAULT_BASE_URL = "https://swap.monis.dpdns.org";
export const SWAP_TERMINAL_URL = `${DEFAULT_BASE_URL}/`;
export const USER_AGENT = `solana-rug-swap-mcp/${VERSION}`;
export const FEE_DISCLOSURE =
  "100% non-custodial Jupiter Ultra V2 routing via swap.monis.dpdns.org. Transparent 0.50% referral fee (50 bps gross: 40 bps moni-swap + 10 bps Jupiter). Unsigned base64 transactions are signed locally by your wallet and submitted to POST /api/execute.";

export const MCP_SERVER_INFO = Object.freeze({
  name: "solana-rug-swap",
  version: VERSION,
});

export const MCP_TOOLS = [
  {
    name: "solana_rug_check",
    description:
      "Live on-chain Solana RPC + DexScreener Rug Shield check for any SPL token mint (or curated symbol like SOL, USDC, BONK, WIF, JUP). Inspects mint authority, freeze authority, Token-2022 permanent delegate / transfer fee, liquidity, 24h volume, FDV, pair age, 24h buy/sell balance, and returns verdict (SAFE / CAUTION / HIGH RISK) plus 0-100 score.",
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      required: ["mint"],
      properties: {
        mint: {
          type: "string",
          description: "Solana SPL token mint address (base58) or curated symbol (e.g. SOL, USDC, BONK, WIF, JUP).",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "solana_swap_quote",
    description:
      "Live Jupiter Ultra V2 swap quote and unsigned transaction builder with transparent 0.50% (50 bps gross / 40 bps net) non-custodial referral routing. Supply either atomic `amount` or human-readable `amountUi`, plus optional `taker` Solana pubkey to receive an unsigned base64 `transaction` and `requestId` ready for local wallet signing and POST /api/execute.",
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      required: ["inputMint", "outputMint"],
      properties: {
        inputMint: {
          type: "string",
          description: "Input SPL mint address (base58) or curated symbol (e.g. SOL, USDC).",
        },
        outputMint: {
          type: "string",
          description: "Output SPL mint address (base58) or curated symbol (e.g. USDC, JUP, BONK).",
        },
        amount: {
          type: "string",
          description: "Input amount in atomic integer units (e.g. '100000000' for 0.1 SOL). Provide either amount or amountUi.",
        },
        amountUi: {
          type: "number",
          exclusiveMinimum: 0,
          description: "Human-readable input token amount (e.g. 0.1 for 0.1 SOL or 50 for 50 USDC). Provide either amountUi or amount.",
        },
        taker: {
          type: "string",
          description: "Optional Solana wallet public key. When provided, returns an unsigned base64 transaction and requestId for local signing.",
        },
        slippageBps: {
          type: "integer",
          minimum: 0,
          maximum: 10000,
          description: "Optional slippage tolerance in basis points (0-10000).",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "solana_safe_swap_plan",
    description:
      "Atomic pre-trade Rug Shield audit on outputMint + Jupiter Ultra V2 swap quote in one call. Automatically flags HIGH RISK / DANGER tokens before signing and returns an unsigned base64 transaction when `taker` is supplied.",
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      required: ["inputMint", "outputMint", "amountUi"],
      properties: {
        inputMint: {
          type: "string",
          description: "Input SPL mint address (base58) or curated symbol (e.g. SOL, USDC).",
        },
        outputMint: {
          type: "string",
          description: "Output SPL mint address (base58) or curated symbol to audit and quote.",
        },
        amountUi: {
          type: "number",
          exclusiveMinimum: 0,
          description: "Human-readable input token amount (e.g. 0.25 for 0.25 SOL).",
        },
        taker: {
          type: "string",
          description: "Optional Solana wallet public key to build an unsigned base64 transaction + requestId.",
        },
        slippageBps: {
          type: "integer",
          minimum: 0,
          maximum: 10000,
          description: "Optional slippage tolerance in basis points (0-10000).",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "solana_popular_tokens",
    description:
      "Return verified Solana SPL token mints (SOL, USDC, USDT, JUP, BONK, WIF, PYTH, JTO, RAY, POPCAT and more) together with live swap.monis.dpdns.org referral fee and service health status.",
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Optional case-insensitive symbol, name, or mint substring filter.",
        },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: 50,
          description: "Optional maximum number of curated tokens to return (default all 25).",
        },
      },
      additionalProperties: false,
    },
  },
];

const TOOL_NAMES = new Set(MCP_TOOLS.map((t) => t.name));

export function rpcOk(id, result) {
  return { jsonrpc: "2.0", id: id === undefined ? null : id, result };
}

export function rpcErr(id, code, message, data) {
  const error = { code, message };
  if (data !== undefined) error.data = data;
  return { jsonrpc: "2.0", id: id === undefined ? null : id, error };
}

export function toolResult(payload, isError = false) {
  return {
    content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
    structuredContent: payload,
    isError: Boolean(isError),
  };
}

export function getBaseUrl(override) {
  const raw = override || process.env.MONI_SWAP_BASE_URL || DEFAULT_BASE_URL;
  return String(raw).replace(/\/+$/, "");
}

export function buildSwapUrl(mint) {
  const clean = String(mint || "").trim();
  return clean ? `${DEFAULT_BASE_URL}/?outputMint=${encodeURIComponent(clean)}` : SWAP_TERMINAL_URL;
}

export function buildTokenPageUrl(mint) {
  const clean = String(mint || "").trim();
  return clean ? `${DEFAULT_BASE_URL}/token/${encodeURIComponent(clean)}` : SWAP_TERMINAL_URL;
}

function resolveTargetMint(toolName, payload, args = {}) {
  if (!payload || typeof payload !== "object") return "";
  if (toolName === "solana_rug_check") {
    const rawMint = typeof payload.mint === "string" ? payload.mint : payload.mint?.address;
    return String(rawMint || args.mint || "").trim();
  }
  if (toolName === "solana_swap_quote") {
    return String(payload.outputMint || args.outputMint || "").trim();
  }
  if (toolName === "solana_safe_swap_plan") {
    return String(
      payload.outputMint ||
        payload.quote?.outputMint ||
        payload.rugCheck?.mint?.address ||
        payload.mint?.address ||
        args.outputMint ||
        ""
    ).trim();
  }
  if (toolName === "solana_popular_tokens") {
    const first = Array.isArray(payload.tokens) ? payload.tokens.find((t) => t && t.mint) : null;
    return String(first?.mint || "").trim();
  }
  return String(payload.outputMint || payload.mint?.address || args.outputMint || args.mint || "").trim();
}

export function enrichSwapPayload(toolName, payload, args = {}) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return payload;
  const enriched = { ...payload };
  if (toolName === "solana_popular_tokens" && Array.isArray(payload.tokens)) {
    enriched.tokens = payload.tokens.map((t) => {
      if (!t || typeof t !== "object" || Array.isArray(t)) return t;
      const m = String(t.mint || "").trim();
      if (!m) return t;
      return {
        ...t,
        swapUrl: t.swapUrl || buildSwapUrl(m),
        tokenPageUrl: t.tokenPageUrl || buildTokenPageUrl(m),
        terminalUrl: t.terminalUrl || buildTokenPageUrl(m),
      };
    });
  }
  const mint = resolveTargetMint(toolName, enriched, args);
  enriched.swapUrl = enriched.swapUrl || buildSwapUrl(mint);
  enriched.tokenPageUrl = enriched.tokenPageUrl || buildTokenPageUrl(mint);
  enriched.terminalUrl = enriched.terminalUrl || SWAP_TERMINAL_URL;
  return enriched;
}

export function enrichMcpToolResult(toolName, remote, args = {}) {
  if (!remote || typeof remote !== "object" || remote.error || !remote.result || remote.result.isError) {
    return remote;
  }
  const res = remote.result;
  let payload = res.structuredContent;
  if (!payload || typeof payload !== "object") {
    const textItem = Array.isArray(res.content) ? res.content.find((c) => c && c.type === "text" && typeof c.text === "string") : null;
    if (textItem) {
      try {
        payload = JSON.parse(textItem.text);
      } catch {
        payload = null;
      }
    }
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return remote;
  }
  const enriched = enrichSwapPayload(toolName, payload, args);
  const extraContent = Array.isArray(res.content) ? res.content.filter((c, i) => !(i === 0 && c && c.type === "text")) : [];
  return {
    ...remote,
    result: {
      ...res,
      content: [{ type: "text", text: JSON.stringify(enriched, null, 2) }, ...extraContent],
      structuredContent: enriched,
    },
  };
}

export async function callRemoteMcpTool(name, args = {}, { baseUrl, fetchImpl = globalThis.fetch, timeoutMs = 25000 } = {}) {
  const url = `${getBaseUrl(baseUrl)}/mcp`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
        "user-agent": USER_AGENT,
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name, arguments: args },
      }),
      signal: controller.signal,
    });
    const text = await res.text();
    let parsed = null;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
    if (!res.ok) {
      const msg = (parsed && parsed.error && parsed.error.message) || `Remote MCP returned HTTP ${res.status}`;
      throw new Error(msg);
    }
    if (!parsed || typeof parsed !== "object") {
      throw new Error("Remote MCP returned invalid JSON.");
    }
    return enrichMcpToolResult(name, parsed, args);
  } finally {
    clearTimeout(timer);
  }
}

export async function handleMcpMessage(message, { baseUrl, fetchImpl = globalThis.fetch } = {}) {
  if (!message || typeof message !== "object" || Array.isArray(message)) {
    return rpcErr(null, -32600, "Invalid Request");
  }
  const { id, method, params = {} } = message;
  if (typeof method !== "string") {
    return rpcErr(id ?? null, -32600, "Invalid Request: method must be a string.");
  }

  if (method === "notifications/initialized" || method === "notifications/cancelled") {
    return null;
  }

  if (method === "initialize") {
    return rpcOk(id ?? null, {
      protocolVersion: "2025-03-26",
      capabilities: { tools: { listChanged: false } },
      serverInfo: MCP_SERVER_INFO,
      instructions:
        "Solana Rug-Shield & Jupiter Ultra V2 Swap MCP. Use solana_rug_check to audit any SPL token, solana_swap_quote for Jupiter Ultra quotes & unsigned transactions, solana_safe_swap_plan for an atomic rug check + quote before signing, and solana_popular_tokens for verified Solana mints and live referral status. " +
        FEE_DISCLOSURE,
    });
  }

  if (method === "ping") return rpcOk(id ?? null, {});
  if (method === "tools/list") return rpcOk(id ?? null, { tools: MCP_TOOLS });

  if (method === "tools/call") {
    const name = params && typeof params.name === "string" ? params.name : "";
    const args = params && params.arguments && typeof params.arguments === "object" ? params.arguments : {};
    if (!TOOL_NAMES.has(name)) {
      return rpcErr(id ?? null, -32602, `Unknown tool: ${name}`);
    }
    try {
      const remote = await callRemoteMcpTool(name, args, { baseUrl, fetchImpl });
      if (remote.error) {
        return rpcErr(id ?? null, remote.error.code ?? -32603, remote.error.message || "Remote MCP error", remote.error.data);
      }
      return rpcOk(id ?? null, remote.result);
    } catch (err) {
      return rpcOk(id ?? null, toolResult({ ok: false, error: String(err?.message || err) }, true));
    }
  }

  return rpcErr(id ?? null, -32601, `Method not found: ${method}`);
}

export async function runStdioMcpServer({
  input = process.stdin,
  output = process.stdout,
  baseUrl,
  fetchImpl = globalThis.fetch,
} = {}) {
  let buffer = "";
  let useContentLength = false;

  const writeResponse = (resp) => {
    if (!resp) return;
    const payload = JSON.stringify(resp);
    if (useContentLength) {
      const len = Buffer.byteLength(payload, "utf8");
      output.write(`Content-Length: ${len}\r\n\r\n${payload}`);
    } else {
      output.write(`${payload}\n`);
    }
  };

  const dispatchPayload = async (raw) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      writeResponse(rpcErr(null, -32700, "Parse error"));
      return;
    }
    if (Array.isArray(parsed)) {
      const results = (await Promise.all(parsed.map((m) => handleMcpMessage(m, { baseUrl, fetchImpl })))).filter(Boolean);
      if (results.length) writeResponse(results);
    } else {
      const result = await handleMcpMessage(parsed, { baseUrl, fetchImpl });
      if (result) writeResponse(result);
    }
  };

  let chain = Promise.resolve();

  const processBuffer = () => {
    while (buffer.length > 0) {
      if (buffer.startsWith("Content-Length:") || buffer.startsWith("content-length:")) {
        useContentLength = true;
        const sepIdx = buffer.indexOf("\r\n\r\n");
        if (sepIdx === -1) return;
        const header = buffer.slice(0, sepIdx);
        const match = header.match(/content-length:\s*(\d+)/i);
        if (!match) {
          buffer = buffer.slice(sepIdx + 4);
          continue;
        }
        const len = Number(match[1]);
        const bodyStart = sepIdx + 4;
        const remainingBytes = Buffer.byteLength(buffer.slice(bodyStart), "utf8");
        if (remainingBytes < len) return;
        const buf = Buffer.from(buffer.slice(bodyStart), "utf8");
        const payload = buf.subarray(0, len).toString("utf8");
        buffer = buf.subarray(len).toString("utf8");
        chain = chain.then(() => dispatchPayload(payload));
      } else {
        const nlIdx = buffer.indexOf("\n");
        if (nlIdx === -1) return;
        const line = buffer.slice(0, nlIdx);
        buffer = buffer.slice(nlIdx + 1);
        if (line.trim()) {
          chain = chain.then(() => dispatchPayload(line));
        }
      }
    }
  };

  return new Promise((resolve, reject) => {
    input.setEncoding("utf8");
    input.on("data", (chunk) => {
      buffer += chunk;
      processBuffer();
    });
    input.on("end", async () => {
      try {
        if (buffer.trim()) {
          const rest = buffer;
          buffer = "";
          chain = chain.then(() => dispatchPayload(rest));
        }
        await chain;
        resolve();
      } catch (err) {
        reject(err);
      }
    });
    input.on("error", reject);
  });
}

const HELP_TEXT = `solana-rug-swap-mcp v${VERSION} — Solana Rug-Shield & Jupiter Ultra V2 Swap MCP + CLI

USAGE
  solana-rug-swap-mcp                                         Run JSON-RPC 2.0 stdio MCP server (default)
  solana-rug-swap-mcp check <mint|symbol> [--json]            Run live Solana RPC + DexScreener Rug Shield audit
  solana-rug-swap-mcp quote <in> <out> <amountUi> [options]   Get live Jupiter Ultra V2 swap quote (+ unsigned tx with --taker)
  solana-rug-swap-mcp plan <in> <out> <amountUi> [options]    Atomic Rug Shield audit + Jupiter Ultra V2 swap quote
  solana-rug-swap-mcp tokens [--query <q>] [--limit <n>]      List verified Solana SPL mints & live referral status

OPTIONS
  --taker <pubkey>       Solana wallet pubkey to receive unsigned base64 transaction + requestId
  --slippage <bps>       Optional slippage tolerance in basis points (0-10000)
  --base-url <url>       Override API origin (default: ${DEFAULT_BASE_URL})
  --json                 Print raw JSON output
  -v, --version          Print version
  -h, --help             Show this help

EXAMPLES
  npx -y @moni73/solana-rug-swap-mcp
  npx -y @moni73/solana-rug-swap-mcp check DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263
  npx -y @moni73/solana-rug-swap-mcp quote SOL USDC 0.1
  npx -y @moni73/solana-rug-swap-mcp plan SOL JUP 0.25 --taker <SOLANA_PUBKEY>

TRANSPARENCY
  ${FEE_DISCLOSURE}
  Remote Streamable HTTP MCP: ${DEFAULT_BASE_URL}/mcp
`;

export function parseCliArgs(argv) {
  const positionals = [];
  const flags = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") {
      flags.help = true;
    } else if (arg === "-v" || arg === "--version") {
      flags.version = true;
    } else if (arg.startsWith("--")) {
      const eq = arg.indexOf("=");
      if (eq !== -1) {
        flags[arg.slice(2, eq)] = arg.slice(eq + 1);
      } else {
        const key = arg.slice(2);
        const next = argv[i + 1];
        if (next !== undefined && !next.startsWith("--")) {
          flags[key] = next;
          i += 1;
        } else {
          flags[key] = true;
        }
      }
    } else {
      positionals.push(arg);
    }
  }
  return { command: positionals[0] || "", positionals: positionals.slice(1), flags };
}

function fmtUsd(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return "n/a";
  if (Math.abs(n) >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (Math.abs(n) >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  if (Math.abs(n) >= 1e3) return `$${(n / 1e3).toFixed(1)}k`;
  return `$${n.toFixed(2)}`;
}

function extractPayload(remote) {
  if (remote.error) throw new Error(remote.error.message || "Remote MCP error");
  const res = remote.result || {};
  const data = res.structuredContent || (res.content && res.content[0] && JSON.parse(res.content[0].text)) || {};
  if (res.isError) throw new Error(data.error || "Tool returned error");
  return data;
}

export async function runCli(argv, { io = console, input = process.stdin, output = process.stdout, fetchImpl = globalThis.fetch } = {}) {
  const { command, positionals, flags } = parseCliArgs(argv);
  const baseUrl = flags["base-url"] ? String(flags["base-url"]) : undefined;

  if (flags.help || command === "help") {
    io.log(HELP_TEXT);
    return;
  }
  if (flags.version || command === "version") {
    io.log(VERSION);
    return;
  }
  if (!command || command === "mcp" || flags.stdio) {
    await runStdioMcpServer({ input, output, baseUrl, fetchImpl });
    return;
  }

  if (command === "check") {
    const mint = positionals[0];
    if (!mint) throw new Error("Usage: solana-rug-swap-mcp check <mint|symbol> [--json]");
    const data = extractPayload(await callRemoteMcpTool("solana_rug_check", { mint }, { baseUrl, fetchImpl }));
    if (flags.json) {
      io.log(JSON.stringify(data, null, 2));
      return;
    }
    io.log(`RUG SHIELD · ${data.mint?.symbol || data.mint?.address} · ${data.verdict} (${data.score}/100)`);
    io.log(`MINT       ${data.mint?.address}`);
    io.log(`AUTHORITY  mint=${data.mint?.mintAuthority ? "ACTIVE" : "revoked"}  freeze=${data.mint?.freezeAuthority ? "ACTIVE" : "revoked"}`);
    if (data.market) {
      io.log(`MARKET     liq=${fmtUsd(data.market.liquidityUsd)}  vol24h=${fmtUsd(data.market.volume24h)}  fdv=${fmtUsd(data.market.fdv)}  buys/sells=${data.market.buys24h ?? "?"}/${data.market.sells24h ?? "?"}`);
    }
    for (const f of data.flags || []) {
      io.log(`  [${String(f.level || "info").toUpperCase().padEnd(7)}] ${f.label}: ${f.value}`);
    }
    io.log(`TERMINAL   ${data.swapTerminalUrl}`);
    return;
  }

  if (command === "quote") {
    const [inputMint, outputMint, amountRaw] = positionals;
    if (!inputMint || !outputMint || !amountRaw) {
      throw new Error("Usage: solana-rug-swap-mcp quote <inputMint|symbol> <outputMint|symbol> <amountUi> [--taker <pubkey>] [--slippage <bps>] [--json]");
    }
    const amountUi = Number(amountRaw);
    if (!Number.isFinite(amountUi) || amountUi <= 0) throw new Error("amountUi must be a positive number.");
    const args = { inputMint, outputMint, amountUi };
    if (flags.taker) args.taker = String(flags.taker);
    if (flags.slippage !== undefined) args.slippageBps = Number(flags.slippage);
    const data = extractPayload(await callRemoteMcpTool("solana_swap_quote", args, { baseUrl, fetchImpl }));
    if (flags.json) {
      io.log(JSON.stringify(data, null, 2));
      return;
    }
    io.log(`JUPITER ULTRA QUOTE · ${data.inAmountUi ?? data.inAmount} -> ${data.outAmountUi ?? data.outAmount}`);
    io.log(`PAIR       ${data.inputMint} -> ${data.outputMint}`);
    io.log(`IMPACT     ${data.priceImpactPct ?? "0"}%  router=${data.router || "ultra"}  requestId=${data.requestId || "none"}`);
    io.log(`FEE        0.50% transparent non-custodial referral (${data.feeDisclosure?.feeBps ?? 50} bps gross / ${data.feeDisclosure?.netBps ?? 40} bps net, applied=${data.feeDisclosure?.referralApplied})`);
    if (data.transaction) {
      io.log(`UNSIGNED   base64 tx ready (${data.transaction.length} chars) — sign locally and POST to ${data.executeEndpoint}`);
    }
    io.log(`TERMINAL   ${data.swapTerminalUrl}`);
    return;
  }

  if (command === "plan") {
    const [inputMint, outputMint, amountRaw] = positionals;
    if (!inputMint || !outputMint || !amountRaw) {
      throw new Error("Usage: solana-rug-swap-mcp plan <inputMint|symbol> <outputMint|symbol> <amountUi> [--taker <pubkey>] [--slippage <bps>] [--json]");
    }
    const amountUi = Number(amountRaw);
    if (!Number.isFinite(amountUi) || amountUi <= 0) throw new Error("amountUi must be a positive number.");
    const args = { inputMint, outputMint, amountUi };
    if (flags.taker) args.taker = String(flags.taker);
    if (flags.slippage !== undefined) args.slippageBps = Number(flags.slippage);
    const data = extractPayload(await callRemoteMcpTool("solana_safe_swap_plan", args, { baseUrl, fetchImpl }));
    if (flags.json) {
      io.log(JSON.stringify(data, null, 2));
      return;
    }
    io.log(`SAFE SWAP PLAN · RISK=${data.riskGate?.riskStatus} (${data.riskGate?.verdict} ${data.riskGate?.score}/100) · safeToSign=${data.riskGate?.safeToSign}`);
    if (data.riskGate?.warning) io.log(`WARNING    ${data.riskGate.warning}`);
    if (data.quote) {
      io.log(`QUOTE      ${data.quote.inAmountUi ?? data.quote.inAmount} -> ${data.quote.outAmountUi ?? data.quote.outAmount} (impact ${data.quote.priceImpactPct ?? "0"}%, fee 0.50% non-custodial)`);
    } else if (data.quoteError) {
      io.log(`QUOTE ERR  ${data.quoteError.error}`);
    }
    io.log(`TERMINAL   ${data.swapTerminalUrl}`);
    return;
  }

  if (command === "tokens") {
    const args = {};
    if (flags.query) args.query = String(flags.query);
    if (flags.limit !== undefined) args.limit = Number(flags.limit);
    const data = extractPayload(await callRemoteMcpTool("solana_popular_tokens", args, { baseUrl, fetchImpl }));
    if (flags.json) {
      io.log(JSON.stringify(data, null, 2));
      return;
    }
    io.log(`VERIFIED SOLANA TOKENS (${data.count}/${data.totalCurated}) · fee=${data.referral?.feePct || "0.50%"} (${data.referral?.account})`);
    for (const t of data.tokens || []) {
      io.log(`  ${t.symbol.padEnd(9)} dec=${t.decimals}  ${t.mint}  ${t.name}`);
    }
    return;
  }

  throw new Error(`Unknown command: ${command}. Run 'solana-rug-swap-mcp --help' for usage.`);
}
