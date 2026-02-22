#!/usr/bin/env node
/**
 * ClawGuard 最小验证：Demo 模式 /check 与 /upload-trace
 * 前置：npm run build && npm run middleware（另开终端保持运行）
 * 用法：node scripts/verify.js  或  npm run verify
 */
const middlewareUrl = process.env.CLAWGUARD_MIDDLEWARE_URL || "http://localhost:3001";

async function check(skillId, expectAllowed) {
  const res = await fetch(`${middlewareUrl}/check`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ skillId, maxRiskTolerance: 80 }),
  });
  const data = await res.json();
  const ok = data.allowed === expectAllowed;
  console.log(`  /check ${skillId}: ${data.allowed ? "ALLOWED" : "DENIED"} ${ok ? "✓" : "✗"}`);
  return ok;
}

async function uploadTrace() {
  const res = await fetch(`${middlewareUrl}/upload-trace`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      sessionId: "verify-session",
      callChain: ["clawguard_check"],
      reasoningTrace: "Verify script.",
    }),
  });
  const ok = res.ok;
  console.log(`  /upload-trace: ${res.status} ${ok ? "✓" : "✗"}`);
  return ok;
}

async function main() {
  console.log("\nClawGuard 验证（需先启动 Middleware: npm run middleware）\n");

  const a = await check("malicious", false);
  const b = await check("benign", true);
  const c = await uploadTrace();

  const all = a && b && c;
  console.log(all ? "\n验证通过。" : "\n验证失败。");
  process.exit(all ? 0 : 1);
}

main().catch((err) => {
  console.error("Error:", err.message);
  console.error("确保 Middleware 已启动: npm run middleware");
  process.exit(1);
});
