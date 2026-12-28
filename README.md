# `@moni73/solana-rug-swap-mcp`

Zero-dependency **Solana Rug-Shield & Jupiter Ultra V2 Swap** Model Context Protocol (MCP) server and CLI for Claude Desktop, Cursor, Windsurf, VS Code, and autonomous trading agents.

- **Live Web Terminal:** [swap.monis.dpdns.org](https://swap.monis.dpdns.org)
- **Remote Streamable HTTP MCP:** `https://swap.monis.dpdns.org/mcp` (`/.well-known/mcp.json`)
- **Live GitHub Pages Scanner:** [adityawirawan002.github.io/solana-rug-swap-mcp](https://adityawirawan002.github.io/solana-rug-swap-mcp/)
- **Live Daily Open Dataset (Hugging Face):** [Moni73/solana-rug-safety-and-defi-funding-snapshot](https://huggingface.co/datasets/Moni73/solana-rug-safety-and-defi-funding-snapshot) (daily top-50 Solana Rug-Shield safety audits & cross-venue DeFi funding)
- **Official MCP Registry:** `io.github.adityawirawan002/solana-rug-swap`

## 1-Command Quickstart (`npx`)

```bash
# Audit any Solana SPL token mint or get a live Jupiter Ultra V2 swap quote — no install required
npx -y @moni73/solana-rug-swap-mcp check DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263
npx -y @moni73/solana-rug-swap-mcp quote SOL USDC 0.1
npx -y @moni73/solana-rug-swap-mcp plan SOL JUP 0.25 --taker <YOUR_SOLANA_PUBKEY>
```

## Claude Desktop / Cursor / Windsurf MCP Setup

Paste into `claude_desktop_config.json`, `.cursor/mcp.json`, or Windsurf MCP settings:

```json
{
  "mcpServers": {
    "solana-rug-swap": {
      "command": "npx",
      "args": ["-y", "@moni73/solana-rug-swap-mcp"]
    }
  }
}
```

Or connect directly to the zero-install remote Streamable HTTP endpoint:

```json
{
  "mcpServers": {
    "solana-rug-swap": {
      "type": "streamable-http",
      "url": "https://swap.monis.dpdns.org/mcp"
    }
  }
}
```

## Exposed MCP Tools (4 Total)

- **`solana_rug_check`** — Live on-chain Solana RPC + DexScreener Rug Shield check for any SPL mint (or symbol like `SOL`, `USDC`, `BONK`, `WIF`, `JUP`). Audits mint authority, freeze authority, Token-2022 permanent delegate & transfer fee, liquidity, 24h volume, FDV, pair age, and 24h buy/sell ratio with a `SAFE` / `CAUTION` / `HIGH RISK` verdict and `0–100` score.
- **`solana_swap_quote`** — Live Jupiter Ultra V2 swap quote and unsigned base64 transaction builder (`amount` atomic units or `amountUi` human units). Supply an optional `taker` Solana pubkey to receive an unsigned base64 `transaction` + `requestId` ready for non-custodial local wallet signing and `POST https://swap.monis.dpdns.org/api/execute`.
- **`solana_safe_swap_plan`** — Atomic pre-trade Rug Shield audit + Jupiter Ultra V2 quote in a single call. Automatically flags `HIGH RISK` / `DANGER` tokens before signing.
- **`solana_popular_tokens`** — Verified Solana SPL mints (`SOL`, `USDC`, `USDT`, `JUP`, `BONK`, `WIF`, `PYTH`, `JTO`, `RAY`, `POPCAT`, and 15 more) plus live `swap.monis.dpdns.org` fee and health status.

## CLI Usage

```bash
# Audit any Solana token mint or curated symbol
npx -y @moni73/solana-rug-swap-mcp check DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263

# Live Jupiter Ultra V2 quote (0.1 SOL -> USDC)
npx -y @moni73/solana-rug-swap-mcp quote SOL USDC 0.1

# Atomic Rug Shield + quote (+ unsigned base64 tx when --taker is passed)
npx -y @moni73/solana-rug-swap-mcp plan SOL JUP 0.25 --taker <YOUR_SOLANA_PUBKEY>

# List verified Solana mints & live referral status
npx -y @moni73/solana-rug-swap-mcp tokens --limit 10
```

## Transparent Fee Disclosure & Security

- **100% Non-Custodial:** Private keys never leave your wallet or local machine. When `taker` is provided, Jupiter Ultra returns an unsigned base64 transaction that you inspect and sign locally before submitting to `POST https://swap.monis.dpdns.org/api/execute`.
- **Transparent 0.50% Jupiter Ultra Referral Fee:** Quotes routed through `swap.monis.dpdns.org` include Jupiter Ultra's verified on-chain referral fee (`50 bps` gross: `40 bps` to moni-swap + `10 bps` to Jupiter; Referral PDA `6Cso17UYVR6cJ83B7uudT8wpsLbrC5ithq3xuJyDs3VV`).
- **Zero Runtime Dependencies:** Pure Node.js ESM (`>=20`).

## License

MIT
