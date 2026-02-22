import type { SuiJsonRpcClient } from "@mysten/sui/jsonRpc";
import { fromBase58 } from "@mysten/bcs";
import type { CheckResult, SkillMetadata } from "./types.js";

/** Demo skill IDs for hackathon - when chain not deployed yet */
const DEMO_SKILLS: Record<string, { riskScore: number }> = {
  malicious: { riskScore: 87 },
  benign: { riskScore: 20 },
  "sui-transfer": { riskScore: 20 },
  transfer: { riskScore: 20 },
  default: { riskScore: 20 },
  "0x6d616c6963696f7573": { riskScore: 87 },
  "0x62656e69676e": { riskScore: 20 },
};

/**
 * Check if a skill can be executed based on chain state.
 * When registryId is set (non-empty, not "0x0"), always queries the chain.
 * When registryId is unset, uses DEMO_SKILLS for demo only.
 */
export async function checkSkill(
  client: SuiJsonRpcClient,
  registryId: string,
  skillId: string,
  maxRiskTolerance: number = 80
): Promise<CheckResult> {
  const normalizedId = skillId.toLowerCase().startsWith("0x") ? skillId.toLowerCase() : `0x${Buffer.from(skillId, "utf8").toString("hex")}`;

  const useChain = registryId && registryId !== "0x0" && registryId.length > 2;

  // Demo mode: only when no chain registry is configured
  if (!useChain) {
    const demoEntry = DEMO_SKILLS[skillId] ?? DEMO_SKILLS[normalizedId];
    if (demoEntry) {
      const allowed = demoEntry.riskScore <= maxRiskTolerance;
      return {
        allowed,
        reason: allowed ? undefined : `risk_score=${demoEntry.riskScore} > max_risk_tolerance=${maxRiskTolerance}`,
        riskScore: demoEntry.riskScore,
        metadata: {
          codeHash: "",
          riskScore: demoEntry.riskScore,
          verificationStatus: 1,
          supplyChainDepth: 0,
        },
      };
    }
    // No registry and not in demo list -> ask to deploy or use known skillId
    return {
      allowed: false,
      reason: "No chain registry configured. Set CLAWGUARD_REGISTRY_ID or use skillId 'malicious'/'benign' for demo.",
    };
  }

  try {
    const obj = await client.getObject({
      id: registryId,
      options: {
        showContent: true,
        showOwner: true,
      },
    });

    if (obj.data?.content?.dataType !== "moveObject") {
      return {
        allowed: false,
        reason: "Registry object not found or invalid",
      };
    }

    const content = obj.data.content as {
      fields: Record<string, unknown>;
      type: string;
    };
    const fields = content.fields;

    // Parse skills table - it has nested object with id
    const skillsTable = fields.skills as { fields?: { id?: { id?: string } } } | undefined;
    const skillsTableId = skillsTable?.fields?.id?.id;
    if (!skillsTableId) {
      return {
        allowed: false,
        reason: "Registry has no skills table",
      };
    }

    // Check blacklist first
    const blacklistTable = fields.blacklist as { fields?: { id?: { id?: string } } } | undefined;
    const blacklistTableId = blacklistTable?.fields?.id?.id;
    if (blacklistTableId) {
      const blacklistFields = await client.getDynamicFields({
        parentId: blacklistTableId,
      });
      const keyBytesNormBl = hexToBytes(normalizedId.toLowerCase());
      for (const df of blacklistFields.data) {
        const keyMatch = keyBytesNormBl && matchDynamicFieldKey(df, normalizedId, keyBytesNormBl);
        if (keyMatch) {
          return {
            allowed: false,
            reason: "Skill is blacklisted",
            riskScore: 100,
          };
        }
      }
    }

    // Look up skill in skills table
    const skillFields = await client.getDynamicFields({
      parentId: skillsTableId,
    });

    const keyBytesNorm = hexToBytes(normalizedId.toLowerCase());
    if (!keyBytesNorm) {
      return { allowed: false, reason: "Invalid skillId format" };
    }

    const debug = typeof process !== "undefined" && process.env?.CLAWGUARD_DEBUG === "1";

    for (const df of skillFields.data) {
      const keyMatch = matchDynamicFieldKey(df, normalizedId, keyBytesNorm);
      if (!keyMatch || !("objectId" in df)) continue;

      const fieldObj = await client.getObject({
        id: df.objectId,
        options: { showContent: true },
      });
      if (fieldObj.data?.content?.dataType !== "moveObject") continue;

      const fieldContent = fieldObj.data.content as { type?: string; fields: Record<string, unknown> };
      const f = fieldContent.fields;
      // Sui Table stores Field<K,V>: object can be { name, value } or value can be nested { type, fields: { risk_score, ... } }
      const rawValue = f?.value;
      const meta: Record<string, unknown> =
        (rawValue && typeof rawValue === "object" && "fields" in (rawValue as object)
          ? (rawValue as { fields: Record<string, unknown> }).fields
          : rawValue && typeof rawValue === "object" && rawValue !== null
            ? (rawValue as Record<string, unknown>)
            : (f ?? {})) as Record<string, unknown>;
      if (debug) {
        console.error("[ClawGuard debug] matched df.name:", JSON.stringify((df as { name?: unknown }).name));
        console.error("[ClawGuard debug] meta.risk_score:", meta?.risk_score ?? meta?.riskScore);
      }
      const riskScore = toNumber(meta?.risk_score ?? meta?.riskScore ?? 100);
      const codeHashBytes = toByteArray(meta?.code_hash);
      const metadata: SkillMetadata = {
        codeHash: "0x" + codeHashBytes.map((b: number) => b.toString(16).padStart(2, "0")).join(""),
        riskScore,
        verificationStatus: toNumber(meta?.verification_status ?? meta?.verificationStatus ?? 0),
        supplyChainDepth: toNumber(meta?.supply_chain_depth ?? meta?.supplyChainDepth ?? 0),
      };

      if (riskScore > maxRiskTolerance) {
        return {
          allowed: false,
          reason: `risk_score=${riskScore} > max_risk_tolerance=${maxRiskTolerance}`,
          riskScore,
          metadata,
        };
      }
      return {
        allowed: true,
        riskScore,
        metadata,
      };
    }

    return {
      allowed: false,
      reason: "Skill not found in registry",
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      allowed: false,
      reason: `Chain query failed: ${msg}`,
    };
  }
}

/** Normalize to hex string for comparison */
function bytesToHex(bytes: number[]): string {
  return "0x" + bytes.map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Extract byte array from RPC value (raw array or { type, value } wrapper) */
function toByteArray(v: unknown): number[] {
  if (Array.isArray(v)) return v as number[];
  if (v && typeof v === "object" && "value" in (v as object) && Array.isArray((v as { value: unknown }).value)) {
    return (v as { value: number[] }).value;
  }
  return [];
}

/** Parse number from RPC (u8 can be number or string); unwrap { type, value } if present */
function unwrapField(v: unknown): unknown {
  if (v !== null && typeof v === "object" && "value" in (v as object)) return (v as { value: unknown }).value;
  return v;
}

/** Parse number from RPC (u8 can be number or string) */
function toNumber(v: unknown): number {
  const x = unwrapField(v);
  if (typeof x === "number" && !Number.isNaN(x)) return x;
  if (typeof x === "string") {
    const n = Number(x);
    if (!Number.isNaN(n)) return n;
  }
  return 0;
}

/** Decode BCS vector<u8>: ULEB128 length then bytes; input is raw bytes (from base64 or base58 decode) */
function decodeBcsVectorU8Bytes(raw: Uint8Array): number[] | null {
  if (raw.length === 0) return [];
  let i = 0;
  let len = 0;
  let shift = 0;
  for (; i < raw.length; i++) {
    len |= (raw[i]! & 0x7f) << shift;
    if ((raw[i]! & 0x80) === 0) break;
    shift += 7;
    if (shift > 28) return null;
  }
  i++;
  if (i + len > raw.length) return null;
  return Array.from(raw.subarray(i, i + len));
}

/** Decode BCS vector<u8> from base64 or base58 (per bcsEncoding) */
function decodeBcsVectorU8(bcsName: string, bcsEncoding?: string): number[] | null {
  let raw: Uint8Array;
  try {
    if (bcsEncoding === "base58") {
      raw = fromBase58(bcsName);
    } else {
      const bin = atob(bcsName);
      raw = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) raw[i] = bin.charCodeAt(i);
    }
  } catch {
    return null;
  }
  return decodeBcsVectorU8Bytes(raw);
}

/** Match dynamic field key (vector<u8>) with our hex skillId; df may have name and/or bcsName */
function matchDynamicFieldKey(
  df: { name?: unknown; bcsName?: string; bcsEncoding?: string },
  hexSkillId: string,
  keyBytesNorm: number[]
): boolean {
  const keyHexNorm = hexSkillId.toLowerCase();

  if (typeof df.bcsName === "string") {
    const nameBytes = decodeBcsVectorU8(df.bcsName, df.bcsEncoding);
    if (nameBytes && nameBytes.length === keyBytesNorm.length && nameBytes.every((b, i) => b === keyBytesNorm[i])) return true;
    if (!nameBytes) {
      const tryBase58 = decodeBcsVectorU8(df.bcsName, "base58");
      if (tryBase58 && tryBase58.length === keyBytesNorm.length && tryBase58.every((b, i) => b === keyBytesNorm[i])) return true;
    }
  }

  const nameBytes = extractKeyBytes(df.name);
  if (nameBytes && nameBytes.length === keyBytesNorm.length && nameBytes.every((b, i) => b === keyBytesNorm[i])) return true;
  if (typeof (df.name as Record<string, unknown>)?.value === "string") {
    return ((df.name as Record<string, unknown>).value as string).toLowerCase() === keyHexNorm;
  }
  return false;
}

function hexToBytes(hex: string): number[] | null {
  const h = hex.startsWith("0x") ? hex.slice(2) : hex;
  if (h.length % 2 !== 0 || !/^[0-9a-fA-F]*$/.test(h)) return null;
  const out: number[] = [];
  for (let i = 0; i < h.length; i += 2) out.push(parseInt(h.slice(i, i + 2), 16));
  return out;
}

function extractKeyBytes(name: unknown): number[] | null {
  if (!name || typeof name !== "object") return null;
  const n = name as Record<string, unknown>;
  if (Array.isArray(n.value)) return n.value as number[];
  if (n.type === "vector<u8>" && Array.isArray(n.value)) return n.value as number[];
  if (n.value && typeof n.value === "object" && Array.isArray((n.value as Record<string, unknown>).value)) {
    return (n.value as { value: number[] }).value;
  }
  if (typeof n.bcs === "string") return decodeBcsVectorU8(n.bcs as string) ?? decodeBcsVectorU8(n.bcs as string, "base58");
  return null;
}
