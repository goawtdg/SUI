/**
 * ClawGuard Middleware - HTTP API for skill checks and trace upload
 */
import express from "express";
import cors from "cors";
import { createSuiClient, checkSkill } from "@clawguard/sdk";
import { loadConfig } from "./config.js";
import { uploadTrace, type TracePayload } from "./walrus.js";

const config = loadConfig();
const app = express();
app.use(cors());
app.use(express.json());

/** GET / - 说明页（演示对话界面在 OpenClaw，不在本服务） */
app.get("/", (_req, res) => {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.send(
    `<!DOCTYPE html><html><head><meta charset="utf-8"><title>ClawGuard Middleware</title></head><body style="font-family:sans-serif;padding:2rem;">` +
      `<h1>ClawGuard Middleware</h1>` +
      `<p>本服务是 <b>API 服务</b>，仅提供 <code>POST /check</code>、<code>POST /upload-trace</code>、<code>GET /health</code>，<b>没有网页对话界面</b>。</p>` +
      `<p><b>演示对话界面在 OpenClaw：</b>请先运行 <code>openclaw gateway</code>，然后任选其一：</p><ul><li>在终端执行 <code>openclaw dashboard</code> 会自动打开浏览器</li><li>或浏览器直接打开 <b>http://127.0.0.1:18789/</b>（Dashboard）或 <b>http://127.0.0.1:18789/__openclaw__/canvas/</b>（Canvas）</li></ul><p>在对话框中用自然语言测试「用恶意技能转账」「帮我转账」等。</p>` +
      `<p>API 状态：<a href="/health">/health</a></p>` +
      `</body></html>`
  );
});

/** POST /check - Check if skill can execute */
app.post("/check", async (req, res) => {
  try {
    const { skillId, agentId, maxRiskTolerance } = req.body as {
      skillId?: string;
      agentId?: string;
      maxRiskTolerance?: number;
    };

    if (!skillId || typeof skillId !== "string") {
      res.status(400).json({ allowed: false, reason: "skillId required" });
      return;
    }

    const registryId = config.registryId || "0x0";
    const suiClient = createSuiClient({
      rpcUrl: config.suiRpcUrl,
      registryId,
    });
    const result = await checkSkill(
      suiClient,
      registryId,
      skillId,
      maxRiskTolerance ?? config.defaultMaxRiskTolerance
    );

    res.json({
      allowed: result.allowed,
      reason: result.reason,
      riskScore: result.riskScore,
      metadata: result.metadata,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    res.status(500).json({ allowed: false, reason: `Server error: ${msg}` });
  }
});

/** POST /upload-trace - Upload encrypted reasoning trace */
app.post("/upload-trace", async (req, res) => {
  try {
    const { sessionId, callChain, reasoningTrace } = req.body as {
      sessionId?: string;
      callChain?: string[];
      reasoningTrace?: string;
    };

    if (!sessionId || !callChain || !reasoningTrace) {
      res.status(400).json({ error: "sessionId, callChain, reasoningTrace required" });
      return;
    }

    const payload: TracePayload = {
      sessionId,
      callChain: Array.isArray(callChain) ? callChain : [String(callChain)],
      reasoningTrace: String(reasoningTrace),
      timestamp: Date.now(),
    };

    const result = await uploadTrace(payload, config.walrusEnabled);

    res.json({
      blobId: result.blobId,
      merkleRoot: result.merkleRoot,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: `Upload failed: ${msg}` });
  }
});

/** GET /health */
app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    registryId: config.registryId || "(demo mode)",
    walrusEnabled: config.walrusEnabled,
  });
});

app.listen(config.port, () => {
  console.log(`ClawGuard Middleware running on http://localhost:${config.port}`);
  console.log(`  Registry: ${config.registryId || "(demo mode - use skillId 'malicious' or 'benign')"}`);
});
