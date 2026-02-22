/**
 * Walrus trace upload - encrypt and store reasoning trace
 * MVP: local file fallback when Walrus SDK has high request count
 */
import * as crypto from "crypto";
import * as fs from "fs";
import * as path from "path";

export interface TracePayload {
  sessionId: string;
  callChain: string[];
  reasoningTrace: string;
  timestamp: number;
}

/** Simple AES-256-GCM encryption for demo (replace with Seal in production) */
function encrypt(data: string, key: Buffer): string {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  let encrypted = cipher.update(data, "utf8", "hex");
  encrypted += cipher.final("hex");
  const authTag = cipher.getAuthTag();
  return iv.toString("hex") + ":" + authTag.toString("hex") + ":" + encrypted;
}

/**
 * Upload trace - MVP uses local file + simulated blobId
 * Full Walrus integration would use @mysten/walrus (2200+ requests)
 */
export async function uploadTrace(
  payload: TracePayload,
  _walrusEnabled: boolean
): Promise<{ blobId: string; merkleRoot?: string }> {
  const data = JSON.stringify(payload);
  const key = crypto.scryptSync("clawguard-demo-key", "salt", 32);

  const encrypted = encrypt(data, key);
  const hash = crypto.createHash("sha256").update(encrypted).digest("hex");
  const blobId = `0x${hash.slice(0, 64)}`;

  // Store locally for demo (in production: upload to Walrus)
  const tracesDir = path.join(process.cwd(), ".clawguard-traces");
  if (!fs.existsSync(tracesDir)) {
    fs.mkdirSync(tracesDir, { recursive: true });
  }
  const filePath = path.join(tracesDir, `${payload.sessionId}-${Date.now()}.enc`);
  fs.writeFileSync(filePath, encrypted, "utf8");

  return {
    blobId,
    merkleRoot: blobId,
  };
}
