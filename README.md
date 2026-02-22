# ClawGuard

**Sui Move 驱动的 OpenClaw Skill 安全外壳 + Wallet Air-Gap 双重护甲**

OpenClaw Hackathon Track 1: Safety & Security

## 使命

在 OpenClaw 获得自由的同时，给它穿上不可绕过的 Move 安全外壳，让人类敢把钱包交给它。我们不阻止进化，我们只让进化可审计、可回滚、可信任。

## 架构

```
OpenClaw Agent → ClawGuard Plugin → ClawGuard Middleware → Sui SkillRegistry
                                      ↓
                                 Walrus (加密推理证据)
```

- **SkillRegistry** (Sui Move): 链上 Skill 注册表、黑名单、风险评分
- **ClawGuard Middleware**: 本地 HTTP 服务，校验请求 + Walrus trace 上传
- **ClawGuard Plugin**: OpenClaw 插件，`clawguard_check` 与 `clawguard_signed_transfer` 工具

## 平台支持

✅ **完全支持 Windows、Linux、macOS**

- **ClawGuard SDK/Middleware/Plugin**: 纯 TypeScript/Node.js，跨平台运行
- **Sui Move 合约**: Sui CLI 支持 Windows 10/11（通过 Chocolatey 或 suiup）
- **OpenClaw**: 支持 Windows（可直接安装或使用 WSL2）

## 快速开始

### 前置要求

- **Node.js** 22+ ([下载](https://nodejs.org/))
- **npm** 或 **yarn**
- **Git**

**Windows 用户额外要求：**
- PowerShell（Windows 10/11 自带）
- （可选）Sui CLI：`choco install sui` 或使用 [suiup](https://github.com/MystenLabs/suiup)

### 1. 安装依赖

```bash
npm install
```

### 2. 构建

```bash
npm run build
```

### 3. 启动 Middleware

```bash
npm run middleware
# 或开发模式
npm run middleware:dev
```

默认运行在 `http://localhost:3001`。

**端口占用**：若遇 `EADDRINUSE`：

- **Windows:** `.\scripts\kill-port.ps1`
- **Linux/Mac:** `chmod +x scripts/kill-port.sh && ./scripts/kill-port.sh`

或换端口：`$env:CLAWGUARD_PORT=3002; npm run middleware`（PowerShell）/ `CLAWGUARD_PORT=3002 npm run middleware`（Bash）。

### 4. 安装 OpenClaw Gateway（如尚未安装）

**Windows PowerShell（若遇“此脚本包含恶意内容”，用方法 1）：**

```powershell
# 方法 1: npm 直接安装（推荐）
.\scripts\install-openclaw-npm-only.ps1

# 方法 2: 官方安装脚本
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
iwr -useb https://openclaw.ai/install.ps1 | iex

# 方法 3: 手动
npm install -g openclaw@latest
openclaw onboard --install-daemon
```

**Linux/Mac:**
```bash
curl -fsSL https://openclaw.ai/install.sh | bash
```

**验证:** `openclaw --version`、`openclaw doctor`、`openclaw status`

更多 Windows 安装与故障排除见 [WINDOWS.md](WINDOWS.md)。

### 5. 安装 ClawGuard 插件

```bash
openclaw plugins install ./packages/clawguard-plugin
```

重启 OpenClaw Gateway 后生效。

### 6. 部署 Sui 合约（可选，链上模式）

需要 [Sui CLI](https://docs.sui.io/build/install)。测试网测试币可从 [Sui Faucet](https://faucet.sui.io/) 领取，无需主网资金。

**Windows:**
```powershell
choco install sui
# 或 suiup（推荐）：从 https://github.com/MystenLabs/suiup/releases 下载，解压后：
.\scripts\setup-suiup-windows.ps1
suiup install sui@testnet
.\scripts\setup-sui-path.ps1
```

**Linux/Mac:**
```bash
curl -sSfL https://raw.githubusercontent.com/MystenLabs/suiup/main/install.sh | sh
suiup install sui@testnet
```

**部署与初始化：**

```bash
cd contracts/clawguard
sui move build
sui client publish --gas-budget 100000000
```

记录输出中的 **Published package ID**（`PACKAGE_ID`）。然后**必须**创建链上 SkillRegistry（仅需一次）：

```bash
sui client call --package <PACKAGE_ID> --module skill_registry --function create_skill_registry --gas-budget 10000000
```

记录输出的 **SkillRegistry 对象 ID**（`REGISTRY_ID`）。注册演示用技能（恶意 87 / 良性 20）：

```powershell
# PowerShell
$env:CLAWGUARD_PACKAGE_ID = "0x你的PACKAGE_ID"
$env:CLAWGUARD_REGISTRY_ID = "0x你的REGISTRY_ID"
cd <项目根目录>
.\scripts\register-demo-skills.ps1
```

**配置环境变量后启动 Middleware：**

- **PowerShell:** `$env:CLAWGUARD_REGISTRY_ID="0x..."; $env:SUI_RPC_URL="https://fullnode.testnet.sui.io"`
- **Bash:** `export CLAWGUARD_REGISTRY_ID=0x... SUI_RPC_URL=https://fullnode.testnet.sui.io`

## 如何验证（方便他人复现）

**最小步骤（Demo 模式，无需链、无需 OpenClaw）：**

1. `npm install && npm run build`
2. **终端 A** 运行：`npm run middleware`（保持运行）
3. **终端 B** 运行：`npm run verify`

若输出「验证通过」即表示 /check（malicious 拒、benign 放）与 /upload-trace 正常。

**可选**：手动执行 `node scripts/demo-check.js malicious`（预期 DENIED）、`node scripts/demo-check.js benign`（预期 ALLOWED）、`node scripts/demo-upload-trace.js`。

**链上模式**：部署合约并设置 `CLAWGUARD_REGISTRY_ID` 后，同上；或在 OpenClaw 对话中输入「用恶意技能转 0.1 SUI 给 0x2」（应被拦截）、「帮我转 0.1 SUI 给 0x2」（应放行）。

---

## Demo 模式说明

未设置 `CLAWGUARD_REGISTRY_ID` 时，Middleware 使用内置 Demo 数据：

- `skillId: "malicious"` → risk_score=87 → DENIED（max_tolerance=80）
- `skillId: "benign"` → risk_score=20 → ALLOWED

## 配置

| 环境变量 | 默认值 | 说明 |
|:---|:---|:---|
| CLAWGUARD_PORT | 3001 | Middleware 端口 |
| SUI_RPC_URL | https://fullnode.testnet.sui.io | Sui RPC |
| CLAWGUARD_REGISTRY_ID | (空) | SkillRegistry 对象 ID，空则 Demo 模式 |
| CLAWGUARD_MAX_RISK_TOLERANCE | 80 | 默认风险容忍度 |

**PowerShell:** `$env:CLAWGUARD_PORT=3001; $env:CLAWGUARD_REGISTRY_ID="0x..."`  
**Bash:** `export CLAWGUARD_PORT=3001 CLAWGUARD_REGISTRY_ID=0x...`

## 项目结构

```
hacktho/
├── contracts/clawguard/     # Sui Move 合约（SkillRegistry、门控 PTB）
├── packages/
│   ├── clawguard-sdk/       # TypeScript SDK（链上查询、PTB 构建）
│   ├── clawguard-middleware/# HTTP 服务 /check、/upload-trace
│   └── clawguard-plugin/    # OpenClaw 插件
├── scripts/                 # 验证(verify.js)、Demo(demo-check*.js)、安装与端口清理
├── WINDOWS.md               # Windows 安装与故障排除
└── README.md
```

## 故障排除

- **端口占用**：使用 `scripts/kill-port.ps1`（Windows）或 `scripts/kill-port.sh`（Linux/Mac），或修改 `CLAWGUARD_PORT`。
- **openclaw/node/sui 命令未找到**：将对应安装目录加入 PATH；Windows 详见 [WINDOWS.md](WINDOWS.md)。
- **sui move build 无法访问 GitHub**：为 Git 配置镜像后删除缓存再构建，例如 `git config --global url."https://ghproxy.com/https://github.com/".insteadOf "https://github.com/"`，**PowerShell** 删除缓存 `Remove-Item -Recurse -Force $env:USERPROFILE\.move\git\* -ErrorAction SilentlyContinue`，**Linux/Mac** `rm -rf ~/.move/git/*`。若镜像仍不可用，在 `contracts/clawguard` 下运行 `.\fetch_sui_framework.ps1` 通过镜像下载框架到 `sui-repo`，再按脚本说明执行 `sui move build`。
- **不要提交构建产物**：`contracts/clawguard/build/` 由编译器生成且可能包含本机路径，已加入 `.gitignore`；若曾误提交，请 `git rm -r --cached contracts/clawguard/build` 后提交。

## License

MIT. 详见 [LICENSE](LICENSE)。
