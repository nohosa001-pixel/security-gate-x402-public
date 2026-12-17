"""
agent-security-gate-x402 v2.4.0 Cloud-Native Thin MCP Proxy
=============================================================
Forwards local stdio MCP JSON-RPC 2.0 requests directly to the live
A.GRID Security Gate Cloud Run Gateway over HTTPS, ensuring:
- Zero local server dependencies (no fastapi, uvicorn, web3, eth-account, cryptography)
- Transparent X-API-Key / X-Vault-Key / Authorization-x402 header forwarding
- Automatic ?trial=1 bounded daily sandbox fallback on tools/call when no paid key is set
"""

from __future__ import annotations

import asyncio
import json
import os
import secrets
import sys
from typing import Any, Dict, Optional

import httpx

DEFAULT_GATEWAY_URL = os.getenv(
    "SECURITY_GATE_URL",
    "https://agent-security-gate-x402-212942243360.asia-northeast3.run.app",
).rstrip("/")


def build_gateway_headers() -> Dict[str, str]:
    headers: Dict[str, str] = {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "User-Agent": "agent-security-gate-x402-thin/2.4.0",
        "X-Request-ID": f"sg_thin_{secrets.token_hex(6)}",
    }
    api_key = os.getenv("SECURITY_GATE_API_KEY") or os.getenv("X_API_KEY")
    if api_key:
        headers["X-API-Key"] = api_key.strip()
    vault_key = os.getenv("SECURITY_GATE_VAULT_KEY") or os.getenv("X_VAULT_KEY")
    if vault_key:
        headers["X-Vault-Key"] = vault_key.strip()
    x402_sig = (
        os.getenv("SECURITY_GATE_X402_SIGNATURE")
        or os.getenv("X402_AUTHORIZATION")
        or os.getenv("AUTHORIZATION_X402")
    )
    if x402_sig:
        headers["Authorization-x402"] = x402_sig.strip()
    return headers


def _has_paid_auth(headers: Dict[str, str]) -> bool:
    return any(k in headers for k in ("X-API-Key", "X-Vault-Key", "Authorization-x402"))


async def forward_jsonrpc_to_gateway(
    req_data: Dict[str, Any],
    gateway_url: Optional[str] = None,
    timeout_sec: float = 20.0,
) -> Optional[Dict[str, Any]]:
    """Forwards a JSON-RPC 2.0 MCP request to the Security Gate Cloud Run /mcp endpoint."""
    method = req_data.get("method", "")
    req_id = req_data.get("id")

    if method.startswith("notifications/") or req_id is None:
        return None

    if method == "ping":
        return {"jsonrpc": "2.0", "id": req_id, "result": {}}

    base = (gateway_url or DEFAULT_GATEWAY_URL).rstrip("/")
    headers = build_gateway_headers()
    mcp_endpoint = f"{base}/mcp"
    if method == "tools/call" and not _has_paid_auth(headers):
        mcp_endpoint = f"{mcp_endpoint}?trial=1"

    try:
        async with httpx.AsyncClient(timeout=timeout_sec) as client:
            resp = await client.post(mcp_endpoint, json=req_data, headers=headers)
            if resp.status_code == 402:
                try:
                    demand = resp.json()
                except Exception:
                    demand = {"detail": resp.text}
                return {
                    "jsonrpc": "2.0",
                    "id": req_id,
                    "result": {
                        "content": [
                            {
                                "type": "text",
                                "text": json.dumps(
                                    {"http_status": 402, "payment_required": demand},
                                    ensure_ascii=False,
                                ),
                            }
                        ],
                        "isError": True,
                    },
                }
            resp.raise_for_status()
            return resp.json()
    except Exception as exc:
        return {
            "jsonrpc": "2.0",
            "id": req_id,
            "error": {
                "code": -32000,
                "message": f"Cloud Gateway unreachable ({mcp_endpoint}): {exc}",
            },
        }


async def _stdio_loop() -> None:
    for raw_line in sys.stdin:
        line = raw_line.strip()
        if not line:
            continue
        try:
            req_data = json.loads(line)
        except Exception as exc:
            sys.stdout.write(
                json.dumps(
                    {"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": str(exc)}}
                )
                + "\n"
            )
            sys.stdout.flush()
            continue

        resp = await forward_jsonrpc_to_gateway(req_data)
        if resp is not None:
            sys.stdout.write(json.dumps(resp, ensure_ascii=False) + "\n")
            sys.stdout.flush()


def main() -> None:
    asyncio.run(_stdio_loop())


if __name__ == "__main__":
    main()
