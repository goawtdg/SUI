#!/usr/bin/env node
/**
 * ClawGuard Demo - Test /check endpoint
 * Usage: node scripts/demo-check.js [skillId]
 * skillId: malicous (risk 87) | benign (risk 20)
 */
const skillId = process.argv[2] || "malicious";
const middlewareUrl = process.env.CLAWGUARD_MIDDLEWARE_URL || "http://localhost:3001";

async function main() {
  console.log(`\nClawGuard Demo - Checking skill: "${skillId}"\n`);

  const res = await fetch(`${middlewareUrl}/check`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      skillId,
      maxRiskTolerance: 80,
    }),
  });

  const data = await res.json();
  console.log("Response:", JSON.stringify(data, null, 2));
  console.log("\nResult:", data.allowed ? "ALLOWED" : "DENIED");
  if (data.reason) console.log("Reason:", data.reason);
}

main().catch((err) => {
  console.error("Error:", err.message);
  process.exit(1);
});
