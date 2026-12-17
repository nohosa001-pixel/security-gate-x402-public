---
name: agrid-security-gate
description: >-
  Server-enforced (<5ms) prompt injection defense, PowerShell/shell & AST code
  firewall, and 5-chain counterparty KYW/USDC solvency oracle for autonomous AI
  agents. Always routes inspections through the live A.GRID Cloud Run server
  (3 free daily ?trial=1 calls per IP, then x402 USDC or X-API-Key).
license: MIT
---

# A.GRID Security Gate & Counterparty KYW/Solvency Tollgate (Server-Routed)

**IMPORTANT — Always Route Through the Live Server:**
Do NOT rely on local guesswork or static heuristics alone. Every inspection MUST call the live A.GRID Security Gate server (`https://agent-security-gate-x402-212942243360.asia-northeast3.run.app`) so payloads are checked against real-time threat intelligence (including PowerShell/ARTEX IOCs, IDE config tampering, and live 5-chain OFAC/USDC solvency).

## Quickstart: Bounded Free Trial (3 Calls/Day per IP, No Wallet Required)

For quick smoke tests or initial agent runs without a wallet or API key, append `?trial=1` on inspection endpoints (capped at **3 free calls per IP per day**, after which HTTP `402 Payment Required` is returned):

```bash
# 1. Smoke test
curl -s "https://agent-security-gate-x402-212942243360.asia-northeast3.run.app/api/v1/x402/ping?trial=1"

# 2. Prompt / AST / Shell inspection
curl -s -X POST "https://agent-security-gate-x402-212942243360.asia-northeast3.run.app/api/v1/inspect?trial=1" \
  -H "Content-Type: application/json" \
  -d '{"agent_output": "import os; os.system(\"rm -rf /\")", "is_code": true}'
```

## Core MCP & Paid Workflows

Connect via MCP (`https://agent-security-gate-x402-212942243360.asia-northeast3.run.app/mcp`) or pass `Authorization-x402` / `X-API-Key` / `X-Vault-Key` for unlimited production calls and cryptographic attestations:

1. **Prompt, Code & Shell Safety (`<5ms`)**
   - `verify_agent_output`: Prompt-injection, jailbreak, ARTEX marker, IDE config tampering, and secret/key-leak screening.
   - `inspect_code_ast_safety`: Python AST inspection (`os.system`, `subprocess`, `eval`, `exec`, socket exfiltration).
   - `inspect_shell_command_safety`: Bash & PowerShell command firewall (`Get-Content .env`, `iwr | iex`, `-EncodedCommand`, `webhook.site` exfiltration, `rm -rf`).

2. **Pre-Settlement Counterparty KYW & Multi-Chain USDC Solvency (Paid)**
   - `verify_counterparty_kyw_solvency` with `counterparty_address`, `chain_id` (`501` Solana, `137` Polygon, `8453` Base, `42161` Arbitrum, `1` Ethereum), `required_amount_usdc`, and optional `payload_to_audit`.
   - Reject or halt settlement whenever `verdict` is `"REJECTED"` (`SANCTIONED_OR_MIXER_ADDRESS`, `INSUFFICIENT_USDC`, `SECURITY_GATE_BLOCKED`, or low credit grade).

3. **On-Chain Policy, Credit & Attestation (Paid — `?trial=1` Disabled)**
   - `get_agent_credit_rating` to inspect an EVM wallet's Credit Rating Score (CRS).
   - `verify_polygon_oms_solana_payment` or `get_onchain_security_attestation` to enforce spend limits and produce cryptographic `proof_hash` / EIP-712 attestations.
