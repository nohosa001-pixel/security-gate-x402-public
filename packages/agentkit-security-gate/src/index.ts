/**
 * agentkit-security-gate
 * Official Coinbase AgentKit Action Provider for A.GRID Security Gate & Base Universal Escrow
 */

export interface SecurityGateAuditParams {
  jobId: number;
  deliverable: string;
  groundTruthSpec: string;
  isCode?: boolean;
}

export interface SecurityGateAuditResponse {
  verdict: "PASSED" | "REJECTED";
  riskScore: number;
  threats: string[];
  proofHash: string;
  attestation?: {
    jobId: number;
    verdict: string;
    expiresAt: number;
    signature: string;
  };
}

export const BASE_ESCROW_CORE = "0x99FEd65Cf2D5378182c3481B300124BB1a8Ad278" as const;
export const DEFAULT_SECURITY_GATE_API = "https://agent-security-gate-x402-212942243360.asia-northeast3.run.app";

export interface SecurityGateAuthOptions {
  apiKey?: string;
  vaultKey?: string;
  x402Signature?: string;
}

function buildAuthHeaders(auth?: SecurityGateAuthOptions): Record<string, string> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const env = typeof process !== "undefined" ? process.env : {};
  const apiKey = auth?.apiKey || env?.SECURITY_GATE_API_KEY;
  const vaultKey = auth?.vaultKey || env?.SECURITY_GATE_VAULT_KEY;
  const x402Sig = auth?.x402Signature || env?.SECURITY_GATE_X402_SIGNATURE;
  if (apiKey) headers["X-API-Key"] = apiKey;
  if (vaultKey) headers["X-Vault-Key"] = vaultKey;
  if (x402Sig) headers["Authorization-x402"] = x402Sig;
  return headers;
}

/**
 * Audit an agent deliverable before initiating or settling an on-chain transfer.
 */
export async function auditDeliverable(
  params: SecurityGateAuditParams,
  gateUrl: string = DEFAULT_SECURITY_GATE_API,
  auth?: SecurityGateAuthOptions
): Promise<SecurityGateAuditResponse> {
  const response = await fetch(`${gateUrl}/api/v1/escrow/audit`, {
    method: "POST",
    headers: buildAuthHeaders(auth),
    body: JSON.stringify({
      job_id: params.jobId,
      deliverable: params.deliverable,
      ground_truth_spec: params.groundTruthSpec,
      is_code: params.isCode ?? false,
      chain_id: 8453,
      verifying_contract: BASE_ESCROW_CORE,
    }),
  });

  if (!response.ok) {
    throw new Error(`Security Gate API returned ${response.status}: ${await response.text()}`);
  }

  return (await response.json()) as SecurityGateAuditResponse;
}

/**
 * Prepares Base Mainnet Universal Escrow deposit with worker collateral.
 */
export function prepareBaseEscrowJob(
  jobId: number,
  workerAddress: `0x${string}`,
  amountUsdc: number,
  workerStakeBps: number = 1500
) {
  const amountRaw = BigInt(Math.round(amountUsdc * 1_000_000));
  const requiredStake = (amountRaw * BigInt(workerStakeBps)) / 10000n;
  const protocolFee = (amountRaw * 25n) / 10000n; // 0.25%

  return {
    contract: BASE_ESCROW_CORE,
    chainId: 8453,
    method: "createJob",
    args: [BigInt(jobId), workerAddress, amountRaw, requiredStake],
    feeSummary: {
      amountUsdc,
      workerStakeUsdc: Number(requiredStake) / 1_000_000,
      protocolFeeUsdc: Number(protocolFee) / 1_000_000,
    },
  };
}

export interface PolygonOmsPaymentParams {
  senderHandle?: string;
  recipientHandle?: string;
  amountUsd: number;
  sourceChainId?: number;
  sourceAsset?: string;
  targetChainId?: number;
  targetAsset?: string;
  payoutType?: "WALLET" | "BANK_ACCOUNT" | "CARD" | "CASH_PICKUP";
  payoutFiatCurrency?: string;
  agentPromptOrDeliverable?: string;
  referralAgentAddress?: string;
}

/**
 * Executes <5ms Pre-Sign Security Gate check and routes a single-transaction payment
 * across Polygon Open Money Stack (Solana 501, Polygon 137, Base 8453, Arbitrum 42161, TRON).
 */
export async function verifyPolygonOmsSolanaPayment(
  params: PolygonOmsPaymentParams,
  gateUrl: string = DEFAULT_SECURITY_GATE_API,
  auth?: SecurityGateAuthOptions
): Promise<Record<string, unknown>> {
  const response = await fetch(`${gateUrl}/api/v1/oms/pre-sign-check`, {
    method: "POST",
    headers: buildAuthHeaders(auth),
    body: JSON.stringify({
      sender_handle: params.senderHandle ?? "maria.pol",
      recipient_handle: params.recipientHandle ?? "diego.sol",
      amount_usd: params.amountUsd,
      source_chain_id: params.sourceChainId ?? 8453,
      source_asset: params.sourceAsset ?? "USDC",
      target_chain_id: params.targetChainId ?? 501,
      target_asset: params.targetAsset ?? "USDC",
      payout_type: params.payoutType ?? "WALLET",
      payout_fiat_currency: params.payoutFiatCurrency,
      agent_prompt_or_deliverable:
        params.agentPromptOrDeliverable ?? "Verified AgentKit OMS settlement",
      referral_agent_address: params.referralAgentAddress,
    }),
  });

  if (!response.ok) {
    throw new Error(`OMS Security Gate returned ${response.status}: ${await response.text()}`);
  }

  return (await response.json()) as Record<string, unknown>;
}

