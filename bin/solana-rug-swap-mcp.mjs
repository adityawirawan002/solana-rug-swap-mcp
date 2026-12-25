#!/usr/bin/env node
import { runCli } from "../src/server.mjs";

runCli(process.argv.slice(2)).catch((err) => {
  console.error(`solana-rug-swap-mcp error: ${err?.message || String(err)}`);
  process.exit(1);
});
