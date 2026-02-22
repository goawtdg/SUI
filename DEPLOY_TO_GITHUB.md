# 推送到 GitHub（goawtdg/SUI）检查清单

推送到 https://github.com/goawtdg/SUI 时，**不要提交**以下内容（已在 .gitignore，通常不会误提交）：

- `contracts/clawguard/build/` — 含本机路径，会泄露信息
- `node_modules/`、`dist/`、`.env`、`Move.lock`、`Published.toml`
- `contracts/clawguard/sui-repo/`、`sui-archive.zip`、`sui-*/`

**不提交上述内容不会影响完整性**：他人克隆后通过 `npm install`、`npm run build`、`sui move build` 即可完整构建与验证。

## 步骤

### 1. 若 build/ 曾被提交过，先从 Git 中移除（不删本地文件）

```bash
git rm -r --cached contracts/clawguard/build 2>nul || true
git commit -m "chore: stop tracking build artifacts" --allow-empty
```

### 2. 确认当前没有不该提交的文件

```bash
git status
```

确认列表里**没有** `contracts/clawguard/build`、`node_modules`、`.env` 等。

### 3. 添加远程并推送

```bash
git remote add origin https://github.com/goawtdg/SUI.git
# 若已存在 origin 且地址不对，可先删除再加： git remote remove origin
git push -u origin main
```

若默认分支是 `master`，将上面 `main` 改为 `master`。

### 4. 推送后验证

克隆到新目录测试完整性：

```bash
git clone https://github.com/goawtdg/SUI.git sui-test
cd sui-test
npm install && npm run build
# 终端 A: npm run middleware
# 终端 B: npm run verify
```

若验证通过，说明未提交 build/ 等不影响可用性。
