#!/usr/bin/env node
/**
 * 直接调用 SDK checkSkill（不经过 Middleware），便于用 CLAWGUARD_DEBUG=1 看链上返回结构。
 * 用法: $env:CLAWGUARD_DEBUG="1"; $env:CLAWGUARD_REGISTRY_ID="0x..."; node scripts/demo-check-sdk-direct.js malicious
 */
import { createSuiClient, checkSkill } from "@clawguard/sdk";

const registryId = process.env.CLAWGUARD_REGISTRY_ID;
const rpcUrl = process.env.SUI_RPC_URL || "https://fullnode.testnet.sui.io";
const skillId = process.argv[2] || "malicious";

if (!registryId) {
  console.error("Set CLAWGUARD_REGISTRY_ID");
  process.exit(1);
}

const client = createSuiClient({ rpcUrl, registryId });
const result = await checkSkill(client, registryId, skillId, 80);
console.log(JSON.stringify(result, null, 2));
console.log("\nResult:", result.allowed ? "ALLOWED" : "DENIED", "riskScore:", result.riskScore);
