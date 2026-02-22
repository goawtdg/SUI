#!/usr/bin/env node
/**
 * ClawGuard Demo - 验证能否构造「门控 PTB」
 * 用法: node scripts/demo-ptb-build.js
 * 可选环境变量: CLAWGUARD_PACKAGE_ID, CLAWGUARD_REGISTRY_ID（不设则用占位符，仅验证构建不报错）
 */
const packageId = process.env.CLAWGUARD_PACKAGE_ID || "0x0000000000000000000000000000000000000000000000000000000000000001";
const registryId = process.env.CLAWGUARD_REGISTRY_ID || "0x0000000000000000000000000000000000000000000000000000000000000002";

async function main() {
  const { buildProtectedTransferPtb } = await import("@clawguard/sdk");
  const tx = buildProtectedTransferPtb({
    packageId,
    registryId,
    agentId: "test-agent",
    skillId: "benign",
    amountMist: 1000000,
    recipient: "0x2",
  });
  const data = tx.getData();
  const n = (data.commands && data.commands.length) || 0;
  console.log("PTB 构建成功。命令数:", n);
  if (n < 2) console.warn("预期至少 2 条命令（splitCoins + create_execution_context + pay_if_allowed）");
  else console.log("验证通过：可据此 PTB 让用户签名，实现数学不可篡改门控。");
}

main().catch((err) => {
  console.error("Error:", err.message);
  process.exit(1);
});
