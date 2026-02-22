# ClawGuard Windows 安装指南

## 完全支持 Windows 10/11 ✅

ClawGuard 的所有组件都可以在 Windows 上运行，无需 WSL 或虚拟机。

## 快速安装步骤

### 1. 安装 Node.js

从 [nodejs.org](https://nodejs.org/) 下载并安装 Node.js 22+，或使用 winget：

```powershell
winget install OpenJS.NodeJS.LTS
```

验证安装：
```powershell
node --version  # 应显示 v22.x.x 或更高
npm --version
```

### 2. 克隆并安装项目

```powershell
git clone <your-repo-url>
cd hacktho
npm install
npm run build
```

### 3. 启动 Middleware

```powershell
npm run middleware
```

如果端口被占用，运行清理脚本：
```powershell
.\scripts\kill-port.ps1
```

或使用其他端口：
```powershell
$env:CLAWGUARD_PORT=3002; npm run middleware
```

### 4. 安装 OpenClaw Gateway

OpenClaw Gateway 是运行 Agent 的核心服务。Windows 上有多种安装方式：

#### 方法 1：npm 手动安装（推荐，避免防病毒误报）

如果遇到"此脚本包含恶意内容"错误，使用此方法：

```powershell
# 运行项目提供的安全安装脚本
.\scripts\install-openclaw-npm-only.ps1
```

或手动执行：
```powershell
# 确保 Node.js 22+ 已安装
node --version

# 全局安装 OpenClaw
npm install -g openclaw@latest

# 运行配置向导
openclaw onboard --install-daemon
```

#### 方法 2：官方安装脚本（可能被防病毒拦截）

**如果遇到防病毒拦截：**

**选项 A：添加例外**
1. 打开 Windows 安全中心
2. 病毒和威胁防护 → 管理设置
3. 添加或排除项 → 添加排除项
4. 选择"文件"，添加 `C:\Users\<你的用户名>\AppData\Local\Temp\openclaw-install`

**选项 B：使用 npm 安装（推荐，避免防病毒拦截）**

**如果遇到权限错误，先运行：**
```powershell
# 修复 npm 权限（可选，如果遇到 EPERM 错误）
.\scripts\fix-npm-permissions.ps1
# 然后重启 PowerShell
```

**然后安装 OpenClaw：**
```powershell
# 方法 1：使用脚本（自动检查版本和权限）
.\scripts\install-openclaw-npm-only.ps1

# 方法 2：手动安装（需要管理员权限或已修复权限）
npm install -g openclaw@latest
openclaw onboard --install-daemon
```

**选项 C：临时禁用实时保护**
1. Windows 安全中心 → 病毒和威胁防护
2. 管理设置 → 临时关闭实时保护
3. 运行安装脚本后重新开启

**步骤 1：设置执行策略**
```powershell
# 以管理员身份运行 PowerShell
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
```

**步骤 2：运行官方安装脚本**
```powershell
iwr -useb https://openclaw.ai/install.ps1 | iex
```

**如果被拦截，使用安全安装脚本：**
```powershell
.\scripts\install-openclaw-safe.ps1
```

这个脚本会：
- 自动检测并安装 Node.js 22+（如果没有）
- 全局安装 `openclaw` CLI
- 启动配置向导（onboarding）

**步骤 3：完成配置向导**
安装完成后会自动运行 `openclaw onboard`，按提示：
- 选择 LLM 提供商（OpenAI、Anthropic、本地模型等）
- 配置 API Key
- 安装 Gateway 守护进程（daemon）

**步骤 4：验证安装**
```powershell
openclaw --version          # 查看版本
openclaw doctor            # 检查配置和依赖
openclaw status            # 查看 Gateway 状态
openclaw dashboard         # 打开 Web 管理界面
```

#### 方法 3：WSL2 安装（推荐，稳定性更好）

**为什么推荐 WSL2？**
- 避免 Windows 休眠导致定时任务（cron）跳过
- 更好的进程管理
- 与 Linux 生态兼容性更好

**步骤 1：安装 WSL2**
```powershell
# 以管理员身份运行
wsl --install
# 重启电脑后，打开 Ubuntu 应用完成初始化
```

**步骤 2：在 WSL2 中安装 OpenClaw**
```bash
# 在 Ubuntu 终端中
curl -fsSL https://openclaw.ai/install.sh | bash
```

**步骤 3：配置**
```bash
openclaw onboard --install-daemon
```

**从 Windows 访问 WSL2 中的 OpenClaw：**
```powershell
# 在 PowerShell 中运行 WSL 命令
wsl openclaw status
wsl openclaw dashboard
```

### 5. 启动 Gateway

**Windows PowerShell：**
```powershell
# Gateway 通常作为系统服务运行，检查状态：
openclaw status

# 如果未运行，启动：
openclaw start

# 打开管理界面：
openclaw dashboard
```

**WSL2：**
```bash
openclaw status
openclaw start
openclaw dashboard
```

### 6. 常见问题

**问题 1：`openclaw` 命令未找到**

检查 npm 全局路径是否在 PATH 中：
```powershell
npm prefix -g
# 将输出路径添加到 PATH 环境变量
```

**问题 2：Gateway 无法启动**

检查端口占用：
```powershell
netstat -ano | findstr :3000  # Gateway 默认端口
.\scripts\kill-port.ps1       # 清理端口
```

**问题 3：Windows 休眠导致定时任务跳过**

- 方法 1：防止 Windows 休眠（电源设置）
- 方法 2：使用 WSL2（推荐）
- 方法 3：部署到 VPS 或云服务器

**问题 4：防病毒软件拦截安装脚本**

**错误信息：** "此脚本包含恶意内容，已被你的防病毒软件阻止"

**解决方案：**

1. **使用 npm 安装（推荐，无需脚本）：**
   ```powershell
   .\scripts\install-openclaw-npm-only.ps1
   ```

2. **添加 Windows Defender 例外：**
   - 打开"Windows 安全中心"
   - 病毒和威胁防护 → 管理设置
   - 添加或排除项 → 添加排除项
   - 选择"文件夹"，添加临时目录：`%TEMP%\openclaw-install`

3. **临时禁用实时保护：**
   - Windows 安全中心 → 病毒和威胁防护 → 管理设置
   - 临时关闭实时保护
   - 运行安装后重新开启

4. **使用安全安装脚本：**
   ```powershell
   .\scripts\install-openclaw-safe.ps1
   ```
   这个脚本会先下载安装脚本到本地，然后运行，可能绕过某些检测。

**问题 5：npm 安装权限错误（EPERM）**

**错误信息：** `Error: EPERM: operation not permitted, mkdir`

**解决方案（按优先级）：**

1. **以管理员身份运行 PowerShell（最简单）：**
   - 右键点击 PowerShell → "以管理员身份运行"
   - 然后运行安装脚本

2. **修复 npm 全局目录权限：**
   ```powershell
   .\scripts\fix-npm-permissions.ps1
   ```
   这个脚本会将 npm 全局目录改为用户可写的位置（`%APPDATA%\npm-global`）

3. **手动修改 npm 配置：**
   ```powershell
   mkdir $env:APPDATA\npm-global
   npm config set prefix "$env:APPDATA\npm-global"
   # 然后重启 PowerShell，再安装
   npm install -g openclaw@latest
   ```

**问题 6：Node.js 版本不满足要求**

**错误信息：** `Unsupported engine: required: { node: '>=22.12.0' }`

**解决方案：**

OpenClaw 需要 Node.js >= 22.12.0。如果当前版本较低：

1. **使用 winget 升级（推荐）：**
   ```powershell
   winget install OpenJS.NodeJS.LTS
   ```

2. **从官网下载：**
   - 访问 https://nodejs.org/
   - 下载并安装最新的 LTS 版本（22.x 或更高）

3. **使用 nvm-windows（如果已安装）：**
   ```powershell
   nvm install 22.12.0
   nvm use 22.12.0
   ```

安装完成后，**重启 PowerShell** 使新版本生效。

### 5. 安装 ClawGuard 插件

```powershell
openclaw plugins install .\packages\clawguard-plugin
```

重启 OpenClaw Gateway 后生效。

### 6. （可选）安装 Sui CLI

**方法 1：Chocolatey**
```powershell
# 先安装 Chocolatey（如果没有）
Set-ExecutionPolicy Bypass -Scope Process -Force; [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor 3072; iex ((New-Object System.Net.WebClient).DownloadString('https://community.chocolatey.org/install.ps1'))

# 安装 Sui
choco install sui
```

**方法 2：suiup（推荐）**

**步骤 1：下载 suiup**
从 [suiup releases](https://github.com/MystenLabs/suiup/releases) 下载 Windows 版本（`suiup-Windows-msvc-x86_64.zip`），解压到任意目录，例如 `D:\suiup-Windows-msvc-x86_64`

**步骤 2：添加 suiup 到 PATH**
运行脚本：
```powershell
.\scripts\setup-suiup-windows.ps1
```
若 suiup 解压到其他目录，请指定路径：`.\scripts\setup-suiup-windows.ps1 -SuiupPath "C:\path\to\suiup-Windows-msvc-x86_64"`

**步骤 3：安装 Sui CLI**
```powershell
suiup install sui@testnet
```

**步骤 4：添加 Sui CLI 到 PATH**
安装完成后，运行：
```powershell
.\scripts\setup-sui-path.ps1
```

这会自动将 `%USERPROFILE%\Local\bin` 添加到 PATH。

**如果仍然找不到命令：**
- 重启 PowerShell
- 或使用完整路径：`D:\suiup-Windows-msvc-x86_64\suiup.exe install sui@testnet`

验证：
```powershell
sui --version
```

## Windows 特定注意事项

### PowerShell 执行策略

如果遇到 "无法加载文件，因为在此系统上禁止运行脚本"：

```powershell
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
```

### PATH 环境变量常见错误

**错误示例**：将 `D:\suiup-Windows-msvc-x86_64\suiup.exe` 添加到 PATH  
**正确做法**：应该添加目录 `D:\suiup-Windows-msvc-x86_64`

**修复方法**：
```powershell
# 运行自动修复脚本
.\scripts\fix-path.ps1
```

**手动修复**：
1. 打开"环境变量"设置（Win + X → 系统 → 高级系统设置 → 环境变量）
2. 在"用户变量"中找到 `Path`
3. 删除包含 `.exe` 的条目（如 `D:\suiup-Windows-msvc-x86_64\suiup.exe`）
4. 添加对应的目录（如 `D:\suiup-Windows-msvc-x86_64`）
5. 重启 PowerShell

### 路径分隔符

所有路径在 PowerShell 中都可以使用 `/` 或 `\`，但建议使用 `/` 以保持跨平台兼容性。

### 环境变量

PowerShell 中设置环境变量（当前会话）：
```powershell
$env:CLAWGUARD_PORT=3001
```

永久设置（用户级别）：
```powershell
[System.Environment]::SetEnvironmentVariable('CLAWGUARD_PORT', '3001', 'User')
```

需要重启终端或重新加载：
```powershell
$env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")
```

### 端口占用

使用提供的脚本清理端口：
```powershell
.\scripts\kill-port.ps1
```

或手动查找并终止进程：
```powershell
# 查找占用 3001 端口的进程
Get-NetTCPConnection -LocalPort 3001 | Select-Object OwningProcess

# 终止进程（替换 PID）
Stop-Process -Id <PID> -Force
```

## 测试

运行 Demo 脚本：

```powershell
# 测试恶意 Skill（应被拒绝）
node scripts\demo-check.js malicious

# 测试良性 Skill（应被允许）
node scripts\demo-check.js benign

# 测试 trace 上传
node scripts\demo-upload-trace.js
```

## 故障排除

### Middleware 无法启动

1. 检查端口是否被占用：`netstat -ano | findstr :3001`
2. 检查 Node.js 版本：`node --version`（需要 22+）
3. 重新构建：`npm run build`

### OpenClaw 插件未加载

1. 检查插件是否安装：`openclaw plugins list`
2. 检查 OpenClaw 版本：`openclaw --version`
3. 查看 OpenClaw 日志：`openclaw logs`

### Sui CLI 命令未找到

1. 检查是否安装：`sui --version`
2. 检查 PATH 环境变量是否包含 Sui 安装目录
3. 重启终端或 PowerShell

## 性能建议

虽然 ClawGuard 可以在 Windows 上运行，但如果你计划长时间运行 OpenClaw 和定时任务，考虑使用 **WSL2** 以获得更好的性能和稳定性。

WSL2 安装：
```powershell
wsl --install
```

然后在 WSL2 中按照 Linux 安装步骤操作。
