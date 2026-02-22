/**
 * ClawGuard Middleware configuration
 */
export interface Config {
  port: number;
  suiRpcUrl: string;
  registryId: string;
  defaultMaxRiskTolerance: number;
  walrusEnabled: boolean;
}

function env(name: string, defaultValue: string): string {
  return process.env[name] ?? defaultValue;
}

function envNum(name: string, defaultValue: number): number {
  const v = process.env[name];
  return v ? parseInt(v, 10) : defaultValue;
}

function envBool(name: string, defaultValue: boolean): boolean {
  const v = process.env[name];
  if (!v) return defaultValue;
  return v.toLowerCase() === "true" || v === "1";
}

export function loadConfig(): Config {
  return {
    port: envNum("CLAWGUARD_PORT", 3001),
    suiRpcUrl: env("SUI_RPC_URL", "https://fullnode.testnet.sui.io"),
    registryId: env("CLAWGUARD_REGISTRY_ID", ""),
    defaultMaxRiskTolerance: envNum("CLAWGUARD_MAX_RISK_TOLERANCE", 80),
    walrusEnabled: envBool("CLAWGUARD_WALRUS_ENABLED", false),
  };
}
