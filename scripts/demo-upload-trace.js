#!/usr/bin/env node
/**
 * ClawGuard Demo - Test /upload-trace endpoint
 */
const middlewareUrl = process.env.CLAWGUARD_MIDDLEWARE_URL || "http://localhost:3001";

async function main() {
  console.log("\nClawGuard Demo - Uploading trace\n");

  const res = await fetch(`${middlewareUrl}/upload-trace`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      sessionId: "demo-session-001",
      callChain: ["clawguard_check", "clawguard_signed_transfer"],
      reasoningTrace: "User requested transfer. Checked skill 'benign', allowed. Generated intent.",
    }),
  });

  const data = await res.json();
  console.log("Response:", JSON.stringify(data, null, 2));
  console.log("\nBlob ID:", data.blobId);
}

main().catch((err) => {
  console.error("Error:", err.message);
  process.exit(1);
});
