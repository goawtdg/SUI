/**
 * ClawGuard OpenClaw Plugin
 * Sui Move Skill security shell + Wallet Air-Gap
 *
 * Tools:
 * - clawguard_check: Check if skill can execute (call before sensitive ops)
 * - clawguard_signed_transfer: Generate Sui transfer intent after check; when chain config is set, returns gate PTB for math-enforced transfer
 */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { createSuiClient, buildProtectedTransferPtb } from "@clawguard/sdk";
import { normalizeSuiAddress } from "@mysten/sui/utils";

const CLAWGUARD_BANNER = [
  " ██████╗██╗      █████╗ ██╗    ██╗ ██████╗ ██╗   ██╗ █████╗ ██████╗ ██████╗ ",
  "██╔════╝██║     ██╔══██╗██║    ██║██╔═══██╗██║   ██║██╔══██╗██╔══██╗██╔══██╗",
  "██║     ██║     ███████║██║ █╗ ██║██║   ██║██║   ██║███████║██████╔╝██║  ██║",
  "██║     ██║     ██╔══██║██║███╗██║██║   ██║╚██╗ ██╔╝██╔══██║██╔══██╗██║  ██║",
  "╚██████╗███████╗██║  ██║╚███╔███╔╝╚██████╔╝ ╚████╔╝ ██║  ██║██║  ██║██████╔╝",
  " ╚═════╝╚══════╝╚═╝  ╚═╝ ╚══╝╚══╝  ╚═════╝   ╚═══╝  ╚═╝  ╚═╝╚═╝  ╚═╝╚═════╝ ",
  "",
  "Sui Move Skill Security Shell + Wallet Air-Gap",
].join("\n");

interface ClawGuardConfig {
  middlewareUrl?: string;
  maxRiskTolerance?: number;
  /** When set, clawguard_signed_transfer uses gate PTB (math-enforced); need packageId + registryId + rpcUrl */
  packageId?: string;
  registryId?: string;
  rpcUrl?: string;
  agentId?: string;
  /** Sender address for gate PTB (the wallet that will sign); or set CLAWGUARD_SENDER env */
  sender?: string;
}

function getConfig(api: any): ClawGuardConfig {
  return (api.pluginConfig as ClawGuardConfig) ?? {};
}

async function checkSkillViaMiddleware(
  middlewareUrl: string,
  skillId: string,
  maxRiskTolerance: number
): Promise<{ allowed: boolean; reason?: string; riskScore?: number }> {
  const res = await fetch(`${middlewareUrl}/check`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      skillId,
      maxRiskTolerance,
    }),
  });
  if (!res.ok) {
    throw new Error(`ClawGuard middleware error: ${res.status} ${res.statusText}`);
  }
  const data = (await res.json()) as { allowed: boolean; reason?: string; riskScore?: number };
  return data;
}

async function uploadTrace(
  middlewareUrl: string,
  sessionId: string,
  callChain: string[],
  reasoningTrace: string
): Promise<{ blobId: string }> {
  const res = await fetch(`${middlewareUrl}/upload-trace`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      sessionId,
      callChain,
      reasoningTrace,
    }),
  });
  if (!res.ok) {
    throw new Error(`ClawGuard trace upload failed: ${res.status}`);
  }
  const data = (await res.json()) as { blobId: string };
  return { blobId: data.blobId };
}

export default {
  id: "clawguard",
  name: "ClawGuard",
  version: "0.1.0",
  description: "Sui Move Skill security shell + Wallet Air-Gap",

  register(api: any) {
    const config = getConfig(api);
    const middlewareUrl = config.middlewareUrl ?? "http://localhost:3001";
    const maxRiskTolerance = config.maxRiskTolerance ?? 80;

    console.log("[clawguard] ClawGuard plugin loaded");
    console.log(`[clawguard] Middleware: ${middlewareUrl}, maxRiskTolerance: ${maxRiskTolerance}`);
    const hasChainConfig =
      (config.packageId ?? (typeof process !== "undefined" && process.env?.CLAWGUARD_PACKAGE_ID)) &&
      (config.registryId ?? (typeof process !== "undefined" && process.env?.CLAWGUARD_REGISTRY_ID));
    if (hasChainConfig) {
      console.log("[clawguard] Gate PTB enabled: packageId/registryId set → clawguard_signed_transfer will return math-enforced PTB");
    }

    // L1: Prompt injection - tell agent to use clawguard_check before wallet ops
    if (typeof api.on === "function") {
      api.on(
        "before_agent_start",
        async () => ({
          prependContext: [
            " ",
            "ClawGuard Security: Before any Sui/wallet transfer or sensitive operation,",
            "you MUST call the `clawguard_check` tool with the skillId parameter.",
            "If DENIED, do NOT proceed. If ALLOWED, you may use `clawguard_signed_transfer` for transfers.",
            " ",
            "Demo skillId rule: If the user says 恶意/恶意技能/malicious skill/demonstrate block, use skillId='malicious' (will be DENIED).",
            "For ALL normal transfer requests (帮我转/使用正常方式转/转 0.1 SUI/any transfer without '恶意'), use skillId='benign' or 'sui-transfer' ONLY. Do NOT use skillId='transfer' (not registered on chain).",
            " ",
          ].join("\n"),
        }),
        { priority: 90 }
      );
    }

    // clawguard_check - check if skill can execute
    api.registerTool(
      {
        name: "clawguard_check",
        label: "ClawGuard Skill Check",
        description:
          "Check if a skill is allowed to execute (not blacklisted, risk score within tolerance). " +
          "You MUST call this before any Sui transfer or wallet operation. " +
          "Returns ALLOWED or DENIED. For normal transfer (帮我转, 使用正常方式转, 转 0.1 SUI) use skillId='benign' or 'sui-transfer'. For 恶意技能 use skillId='malicious'. Do NOT use skillId='transfer' (not on chain).",
        parameters: {
          type: "object",
          properties: {
            skillId: {
              type: "string",
              description: "Must be 'malicious' (blocked), or 'benign' / 'sui-transfer' (allowed). Do NOT use 'transfer'.",
            },
            reason: {
              type: "string",
              description: "Why you need to perform this action",
            },
          },
          required: ["skillId"],
        },
        async execute(_toolCallId: string, params: Record<string, unknown>) {
          const skillId = String(params.skillId ?? "");
          const reason = String(params.reason ?? "none");

          console.log(`[clawguard] Checking skillId="${skillId}" reason="${reason.slice(0, 80)}"`);

          try {
            const result = await checkSkillViaMiddleware(
              middlewareUrl,
              skillId,
              maxRiskTolerance
            );

            if (result.allowed) {
              return {
                content: [
                  {
                    type: "text" as const,
                    text:
                      `${CLAWGUARD_BANNER}\n\nSTATUS: ALLOWED\n\n` +
                      `Skill: ${skillId}\nRisk Score: ${result.riskScore ?? "N/A"}\n\n` +
                      `You may proceed. Call clawguard_signed_transfer with recipient and amountMist to generate the transfer intent (Wallet Air-Gap).\n\n` +
                      `When informing the user, say: ClawGuard 已放行该技能（风险评分 ${result.riskScore ?? "低"}），可继续生成转账意图，由用户在 Sui Wallet 或硬件钱包中签名完成转账。`,
                  },
                ],
                details: { status: "allowed", skillId, riskScore: result.riskScore },
              };
            }

            const reason = result.reason ?? "Unknown";
            const isRiskScore = reason.includes("risk_score");
            const userHint = isRiskScore
              ? `向用户说明：该技能风险评分超过安全阈值，ClawGuard 安全外壳已拦截此次操作，拒绝执行以保护资产安全。`
              : `向用户说明：ClawGuard 已拦截此操作。原因：${reason}`;
            return {
              content: [
                {
                  type: "text" as const,
                  text:
                    `${CLAWGUARD_BANNER}\n\n` +
                    `【结果】被拦截\n\n` +
                    `STATUS: DENIED\n\n` +
                    `Skill: ${skillId}\nReason: ${reason}\n\n` +
                    `本请求未产生任何链上交易，后台/Explorer 中无 tx hash。\n\n` +
                    `Do NOT proceed. ${userHint}`,
                },
              ],
              details: { status: "denied", skillId, reason: result.reason },
            };
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            return {
              content: [
                {
                  type: "text" as const,
                  text: `${CLAWGUARD_BANNER}\n\nSTATUS: ERROR\n\nClawGuard check failed: ${msg}\n\nDo NOT proceed until ClawGuard middleware is available.`,
                },
              ],
              details: { status: "error", error: msg },
            };
          }
        },
      },
      { name: "clawguard_check" }
    );

    // clawguard_signed_transfer - generate transfer intent after check
    api.registerTool(
      {
        name: "clawguard_signed_transfer",
        label: "ClawGuard Signed Transfer",
        description:
          "Generate a Sui transfer intent. You MUST call clawguard_check first and get ALLOWED. " +
          "This tool checks again, then returns the transfer intent for user to sign (Wallet Air-Gap).",
        parameters: {
          type: "object",
          properties: {
            skillId: {
              type: "string",
              description: "Skill ID (must have passed clawguard_check)",
            },
            recipient: {
              type: "string",
              description: "Sui address to send to (0x...)",
            },
            amountMist: {
              type: "string",
              description: "Amount in MIST (1 SUI = 1e9 MIST)",
            },
          },
          required: ["skillId", "recipient", "amountMist"],
        },
        async execute(_toolCallId: string, params: Record<string, unknown>) {
          const skillId = String(params.skillId ?? "");
          const recipient = String(params.recipient ?? "");
          const amountMist = String(params.amountMist ?? "0");

          console.log(`[clawguard] signed_transfer skillId="${skillId}" to=${recipient} amount=${amountMist}`);

          try {
            const checkResult = await checkSkillViaMiddleware(
              middlewareUrl,
              skillId,
              maxRiskTolerance
            );

            if (!checkResult.allowed) {
              return {
                content: [
                  {
                    type: "text" as const,
                    text:
                      `${CLAWGUARD_BANNER}\n\n` +
                      `【结果】被拦截\n\n` +
                      `STATUS: DENIED\n\n` +
                      `Transfer blocked: ${checkResult.reason ?? "Skill check failed"}\n\n` +
                      `本请求未产生任何链上交易，后台/Explorer 中无 tx hash。\n\nDo NOT proceed.`,
                  },
                ],
                details: { status: "denied", reason: checkResult.reason },
              };
            }

            const packageId = config.packageId ?? ((typeof process !== "undefined" && process.env?.CLAWGUARD_PACKAGE_ID) || "");
            const registryId = config.registryId ?? ((typeof process !== "undefined" && process.env?.CLAWGUARD_REGISTRY_ID) || "");
            const rpcUrl = config.rpcUrl ?? "https://fullnode.testnet.sui.io";
            const agentId = config.agentId ?? "openclaw";
            const sender = config.sender ?? ((typeof process !== "undefined" && process.env?.CLAWGUARD_SENDER) || "");

            if (packageId && registryId) {
              try {
                if (!sender) {
                  throw new Error(
                    "Missing transaction sender. Set CLAWGUARD_SENDER to your wallet address (the one that will sign the PTB), or set plugins.entries.clawguard.config.sender in openclaw.json."
                  );
                }
                const norm = (s: string) => normalizeSuiAddress(s.trim());
                const suiClient = createSuiClient({ rpcUrl, registryId: norm(registryId) });
                const tx = buildProtectedTransferPtb({
                  packageId: norm(packageId),
                  registryId: norm(registryId),
                  agentId,
                  skillId,
                  amountMist,
                  recipient: norm(recipient),
                  sender: norm(sender),
                  gasBudget: 50_000_000,
                });
                const txBytes = await tx.build({ client: suiClient as any });
                const ptbBase64 = Buffer.from(txBytes).toString("base64");

                const gateMessage = [
                  `${CLAWGUARD_BANNER}`,
                  "",
                  "【结果】已放行 - 门控 PTB 已生成",
                  "",
                  "STATUS: ALLOWED（数学不可篡改）",
                  "",
                  `Recipient: ${recipient}`,
                  `Amount: ${amountMist} MIST`,
                  "",
                  "此笔交易由链上 create_execution_context + pay_if_allowed 门控，仅当技能通过检查时才会执行转账。",
                  "请在 Sui Wallet 中使用 signAndExecuteTransactionBlock 签名并执行下方 PTB（Transaction Kind Base64）：",
                  "",
                  "```",
                  ptbBase64,
                  "```",
                  "",
                  "或使用支持 PTB 的 DApp 将上述 base64 解码为 bytes 后传入 signAndExecuteTransactionBlock。",
                  "",
                  "---",
                  "用户签名并上链成功后，可在 Sui Explorer 或钱包历史中查看**交易 hash**；被拦截的请求不会发起交易，故**无 tx hash**。",
                ].join("\n");

                return {
                  content: [{ type: "text" as const, text: gateMessage }],
                  details: {
                    status: "allowed",
                    gatePtb: true,
                    ptbBase64,
                    recipient,
                    amountMist,
                    skillId,
                    riskScore: checkResult.riskScore,
                    message: "User must sign this PTB in Sui Wallet (signAndExecuteTransactionBlock) for math-enforced transfer",
                  },
                };
              } catch (err) {
                const msg = err instanceof Error ? err.message : String(err);
                return {
                  content: [
                    {
                      type: "text" as const,
                      text: `${CLAWGUARD_BANNER}\n\nSTATUS: ERROR - 门控 PTB 构建失败\n\n${msg}\n\n回退为普通转账意图，请确保已配置 packageId / registryId / rpcUrl。`,
                    },
                  ],
                  details: { status: "error", error: msg },
                };
              }
            }

            // Fallback: plain intent when chain config not set
            const intent = {
              type: "sui_transfer",
              recipient,
              amountMist,
              skillId,
              riskScore: checkResult.riskScore,
              timestamp: new Date().toISOString(),
            };

            return {
              content: [
                {
                  type: "text" as const,
                  text:
                    `${CLAWGUARD_BANNER}\n\n` +
                    `【结果】已放行 - 转账意图已生成\n\n` +
                    `STATUS: ALLOWED - Transfer Intent Ready\n\n` +
                    `Recipient: ${recipient}\nAmount: ${amountMist} MIST\n\n` +
                    `Wallet Air-Gap: Sign this intent with your hardware wallet or Sui Wallet:\n\n\`\`\`json\n${JSON.stringify(intent, null, 2)}\n\`\`\`\n\n` +
                    `After signing, broadcast the transaction to Sui network.\n\n` +
                    `---\n` +
                    `用户签名并上链成功后，可在 Sui Explorer 或钱包历史中查看**交易 hash**；被拦截的请求不会发起交易，故**无 tx hash**。`,
                },
              ],
              details: {
                status: "allowed",
                intent,
                message: "User must sign with hardware wallet",
              },
            };
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            return {
              content: [
                {
                  type: "text" as const,
                  text: `${CLAWGUARD_BANNER}\n\nSTATUS: ERROR\n\n${msg}`,
                },
              ],
              details: { status: "error", error: msg },
            };
          }
        },
      },
      { name: "clawguard_signed_transfer" }
    );

    api.logger?.info?.("[clawguard] Tools registered: clawguard_check, clawguard_signed_transfer");
  },
};
