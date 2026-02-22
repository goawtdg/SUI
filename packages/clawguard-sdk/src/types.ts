/**
 * Skill metadata from chain (matches Move SkillMetadata)
 */
export interface SkillMetadata {
  codeHash: string;
  riskScore: number;
  verificationStatus: number;
  supplyChainDepth: number;
}

/**
 * Result of checkSkill - whether execution is allowed
 */
export interface CheckResult {
  allowed: boolean;
  reason?: string;
  riskScore?: number;
  metadata?: SkillMetadata;
}

/**
 * ClawGuard SDK config
 */
export interface ClawGuardConfig {
  /** Sui RPC URL (e.g. https://fullnode.testnet.sui.io) */
  rpcUrl: string;
  /** SkillRegistry shared object ID (0x...) */
  registryId: string;
  /** Default max risk tolerance (0-100), overridable per check */
  defaultMaxRiskTolerance?: number;
}
