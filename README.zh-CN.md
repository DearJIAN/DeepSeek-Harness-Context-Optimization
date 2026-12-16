# DeepSeek Harness 上下文优化

[English](README.md) · [工程现状](CURRENT_STATE.md) · [AI 维护入口](AGENTS.md)

**Tool Search** 按需声明 MCP 工具，保留截短的 Skill 目录。**Tool Search + Skill Search** 同时按需发现 Skill，匹配后由原生 `skill(name)` 加载正文。原有 **Standard** 可用于对照和回退。插件沿用 Harness 的权限、审批、沙箱及工具执行路径。本仓库提供隔离安装、诊断、修复、基准实验和维护文档。0.2.2 增加 0.3.0-rc.2 的注册表适配；其本机验证范围和未完成的隔离验证见兼容性说明。

## 同一句问候的界面对比

以下是用户提供的两张 Desktop 截图：两次输入都是 `hi`。联合预设显示约 **16K tok**；标准模式显示约 **96.9K tok**，并显示注入了 `skill-catalog`。这是界面显示的近似用量示例；截图未说明模型、缓存状态或其他完整测试条件，不宜据此推断固定节省比例或普遍性能。

**联合预设：Tool Search + Skill Search**

![联合预设对 hi 的截图，显示约 16K tok](docs/images/greeting-combined-preset.jpg)

**标准模式：Standard**

![标准模式对 hi 的截图，显示 skill-catalog 和约 96.9K tok](docs/images/greeting-standard.jpg)

## 在 Windows 隔离环境复现

已验证 Harness Desktop **0.2.2-rc.5** 和 Node.js **24.22.3**。在 PowerShell 7 中，将 `HARNESS_INSTALL` 设置为本机 Desktop 安装目录。

```powershell
npm ci --ignore-scripts --offline
npm test
node scripts/build.mjs (Join-Path $env:HARNESS_INSTALL 'resources/app.asar') dist/bundle
node scripts/profile.mjs init .lab --apply
node scripts/profile.mjs install .lab dist/bundle --apply
node scripts/profile.mjs check .lab
pwsh -NoProfile -File benchmarks/run.ps1 -HarnessRoot $env:HARNESS_INSTALL -Lab .lab -Runs 3
```

- **诊断**。把 `$session` 设为本地会话日志路径，运行 `node scripts/diagnose.mjs $session`。
- **修复**。运行 `node scripts/profile.mjs repair .lab` 预览，确认是受管链接丢失时加 `--apply`。
- **卸载／回退**。运行 `node scripts/profile.mjs uninstall .lab --apply` 或 `node scripts/profile.mjs rollback .lab --apply`。两者恢复隔离清单并移除本项目的安装链接。[详细步骤](docs/install.md)

## 对照结果

真实 Desktop 复合任务中，两种模式均完成任务并使用 Skill、GitHub 和 REA。Standard 使用 **676,971** 输入 Token，联合优化预设使用 **70,388**，下降 **89.60%**。未缓存输入从 **21,355** 降至 **8,564**。严格同文问候的归档样本为 **129,208** 和 **19,743** 输入 Token，两条记录缓存条件不同。三种模式均完成 **3/3** 次无密钥隔离实验，使用真实 Harness、确定性适配器和本地 stdio MCP。[完整结果和限制](docs/validation.md)

```powershell
node benchmarks/compare.mjs benchmarks/data/provider-historical.json
node benchmarks/compare.mjs benchmarks/data/fixture-windows.json
```

[架构](docs/architecture.md) · [兼容性](COMPATIBILITY.md) · [故障手册](docs/troubleshooting.md) · [升级发布](docs/release.md) · [许可证](docs/redistribution.md)。自研代码许可证待维护者选定，上游运行时从官方获取。

[历史验收与正式环境复验](docs/historical-acceptance.zh-CN.md) 归档了早期隔离试验、正式 Desktop 回退缺陷、默认预设修复与缓存复验。
