# 历史验收与正式环境复验

本页是四份本地报告的公开归档。按验证阶段保留运行条件、观察结果、失败案例和恢复方法。剔除了本机路径、私有仓库信息、会话标识、请求原文和个人配置。以下是 **0.2.0 实现期间的历史结果**。0.2.1 工程打包的实测另见 [验收报告](validation.md)。

## 1. Tool Search 隔离验收

Windows，Harness 0.2.2-rc.5 的独立 Headless profile。Standard 和 Tool Search (`local-tool-search`) 使用同一 DeepSeek Account / Flash / High 路由和 309 个已联通 MCP 工具。沙箱为只读，审批策略为 `never`。当时未改正式 Desktop。

| 首轮问候 | Standard | Tool Search |
|---|---:|---:|
| 工具 Schema / MCP Schema / 延迟工具 | 340 / 309 / 0 | 32 / 0 / 0 |
| Skill 目录条数 / UTF-8 字节 | 118 / 45,134 | 118 / 27,225 |
| 会话记录中的工具 Schema JSON 字节 | 396,334 | 28,799 |
| 会话记录中的系统提示字节 | 7,751 | 7,998 |
| 主请求出站 JSON 字节 | 968,886 | 180,011 |
| 完整输入 / 缓存命中 / 未缓存 | 119,648 / 109,440 / 10,208 | 16,206 / 1,664 / 14,542 |

两侧缓存条件不同。联合比较中的同规模热缓存样本另见 [三预设数据](../benchmarks/data/provider-phase2-historical.json)。当时 Tool Search 的收尾复测为 15,805 完整输入、8,320 缓存命中和 176,303 出站 JSON 字节。Headless 原型普通续聊样本为 14,353 完整输入、14,208 缓存命中。

- 普通问候未触发工具搜索。Skill 仍可自然发现或显式调用。验证覆盖英文润色、平台开发技能入口和飞书技能发现。飞书验证止于加载说明。
- GitHub 串行只读查询成功。搜索后第二个主请求为 36 个工具，包含 4 个 `defer_loading`、4 个 `tool_addition`、4 个 `tool_reference`。该步完整输入 17,365，缓存命中 16,256。另一次并行测试遇到 MCP 断线，如实记录为失败。
- REA 原始 MCP 工具完成本地 PNG 字节熵只读检查。另一个原型样本重开 GitHub 会话后直接调用已激活工具，恢复首步完整输入 16,764，缓存命中 16,512。
- 只读沙箱的原生文件写入返回 `FS_SANDBOX_DENIED`。为已激活的 REA 工具附加一次性测试审批闸后，在同一策略下返回 `APPROVAL_REJECTED`。原生会话日志记录了两次拒绝。
- 隔离环境重新选择 Standard 后，工具搜索入口消失，309 个 MCP 恢复首步声明。搜索单测 5 项通过。第一阶段只为 Skill 目录设定 160 字符上限。
- 工具搜索按 Agent 作用域更换自身的 allow mask。原始 MCP 注册、审批、工具执行及 `projectToolUpdates` 仍由 Harness 处理。第一阶段临时凭据清理曾受策略阻止，第二阶段经复核已清理隔离副本。

## 2. Skill Search 隔离验收

同一 Windows Harness、工作目录、账户路由和权限下，对照 Standard、Tool Search、Tool Search + Skill Search。联合模式通过有序预步监听过滤新产生的 `skill-catalog`，保留原生调用及其他上下文。搜索读取完整可调用 Skill 元数据，再使用原生 `skill(name)` 或 `/skill-name`。热缓存首轮完整输入依次为 **119,648 / 16,206 / 10,183**。联合模式首次观测为 **10,183**，其中 **8,647** 未缓存。逐轮数据、目录大小和 JSON 请求体见 [三预设归档](../benchmarks/data/provider-phase2-historical.json)。

| 场景 | 当时实测 |
|---|---|
| 问候与普通续轮 | 完成，无搜索调用，无 Skill 目录 |
| 科研 idea 审核 | 先搜索，再按顺序加载 `ccf-humanization`、`ccf-common`、`ccf-idea-reviewer` |
| 英文论文写作和润色 | 找到并加载写作、润色和引言 Skill |
| 审稿与文献检索 | 加载 CCFA 前置、审稿和检索 Skill，测试止于 Skill 加载 |
| Nature 科研图 | 找到并加载 `nature-figure` |
| PPT 与 Word | 两种 Skill 均加载成功。开放式办公流程另出现一次 `SEARCH_FAILED` |
| 飞书文档、知识库与平台开发 | 找到并加载相应 Skill。未访问真实飞书资源或平台服务器 |
| Skill + GitHub MCP | 加载润色 Skill 后，原生 GitHub 工具重试成功。另有连接失败和断线，未切到 shell 绕过 |
| Skill + REA MCP | 找到相关 Skill 后，原生 REA 工具完成只读字节熵检查 |
| 显式调用与无匹配 | `/academic-humanizer` 走原生调用。无匹配测试没有加载无关或虚构 Skill |
| 隔离进程重开并恢复同一 REA 会话 | 37 个声明含 4 个已激活工具，直接调用 REA，无重复搜索或 Skill 加载，无目录注入。恢复首步缓存命中 19,200 / 20,668 |
| 自动化 | Tool Search 5 项、Skill Search 6 项通过，覆盖完整描述、前置链、多查询、调用资格和目录过滤 |

第二阶段确认仅删除隔离环境的临时凭据副本，正式凭据保留。隔离进程恢复已验证。正式 Desktop 重启及外部客户端同步在这个阶段未验证。外部配置生成器的覆盖风险仍需单独测试。

## 3. 正式 Desktop 初次复验与回退

2026-12-04，Windows，Harness 0.2.2-rc.5，DeepSeek Account / Flash / High。这一阶段发现预设切换缺陷，随后回退。它发生在下一节修复之前。

- 联合模式首次问候为 **19,743** 完整输入、**18,207** 未缓存、**1,536** 缓存命中。首个请求有 57 个工具，MCP 和 Skill 目录均为零。
- 同会话续轮为 **19,990** 完整输入、**278** 未缓存、**19,712** 缓存命中，约 **98.6%**。
- 复合任务先经 `skill_search` 找到 `paper-polish`，由原生 `skill` 加载，随后 GitHub MCP 的提交查询和 REA MCP 的 PNG 字节熵检查均成功。显式 `/academic-humanizer` 也触发原生 Skill 加载。
- **确认的缺陷**。从联合模式创建空 Agent，再在同一会话切换至 Standard。选中事件已记录 Standard，实际请求仍含 `tool_search`。56 个工具中 MCP 为零，Skill 目录恢复为 118 条。这将问题定位到原 Agent 上遗留的候选工具限制。
- **当时的回退**。退出 Desktop，将默认预设恢复为 `standard` 并重启。全新 Standard 会话实际请求恢复至 364 个工具、309 个 MCP 和 118 条 Skill 目录，且完成回复。
- **CC Switch**。当时检查了现有设置下的客户端和账户菜单，未找到可只同步当前 Harness 账户并保持其他设置的命令。未执行供应商配置写回，不能据此确认同步覆盖风险已通过验证。

## 4. 默认预设修复与缓存复验

同日后续验证，环境和模型路线同上。修复在宿主统一处理 Agent 创建和实际预设选择。候选限制与搜索入口按 Agent 绑定一次，进入 Standard 时撤销。Skill Search 继续绑定联合预设。

- 空会话从联合模式切换至 Standard 后实际发请求，恢复 **364** 个工具、**309** 个 MCP、**118** 条 Skill 目录，两个搜索入口均消失。
- 另一空会话从联合模式切至 Standard，再切回联合模式。实际请求为 **57** 个工具、**0** MCP、**0** Skill 目录，两个搜索入口均注册。GitHub 只读查询成功，按需激活 **4** 个候选工具。
- Desktop 正常重启后，新会话默认 **Tool Search + Skill Search**，ID `local-skill-search`。本阶段 12 项自动化测试通过，未操作 CC Switch。

| 正式 Desktop 请求 | 完整输入 | 缓存命中 | 未缓存 | 命中率 |
|---|---:|---:|---:|---:|
| 已有可复用前缀的问候首轮 | 19,743 | 18,304 | 1,439 | 92.71% |
| 同会话普通续聊 | 19,876 | 19,712 | 164 | 99.17% |
| GitHub 工具新加入的单步 | 21,176 | 20,224 | 952 | 95.50% |
| 工具激活后下一轮普通聊天 | 21,716 | 21,504 | 212 | 99.02% |

以上是主会话各步供应商 usage，单步和整轮多步合计分别统计。暖前缀读数与初次复验的低缓存读数并存，不能用其中任一条推断固定费用。复合任务的独立两模式对照见 [Desktop 数据](../benchmarks/data/provider-historical.json)。

复现入口见 [安装及隔离命令](install.md)、[故障手册](troubleshooting.md) 和 [维护 Skill](../.agents/skills/harness-maintenance/SKILL.md)。当前项目状态见 [CURRENT_STATE.md](../CURRENT_STATE.md)。
