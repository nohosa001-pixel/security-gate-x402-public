FROM python:3.11-slim

WORKDIR /app

COPY pyproject.toml README.md LICENSE security_gate_mcp_proxy.py ./

RUN pip install --no-cache-dir .

ENV PYTHONUNBUFFERED=1

CMD ["agent-security-gate-x402"]
