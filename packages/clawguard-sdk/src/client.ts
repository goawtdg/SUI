import { SuiJsonRpcClient } from "@mysten/sui/jsonRpc";
import type { ClawGuardConfig } from "./types.js";

export type SuiClient = SuiJsonRpcClient;

/**
 * Create Sui client from config
 */
function getNetworkFromUrl(url: string): "mainnet" | "testnet" | "devnet" | "localnet" {
  if (url.includes("testnet")) return "testnet";
  if (url.includes("devnet")) return "devnet";
  if (url.includes("localhost") || url.includes("127.0.0.1")) return "localnet";
  return "mainnet";
}

export function createSuiClient(config: ClawGuardConfig): SuiJsonRpcClient {
  return new SuiJsonRpcClient({
    url: config.rpcUrl,
    network: getNetworkFromUrl(config.rpcUrl),
  });
}
