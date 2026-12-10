# LoopForge：把一次交付收成可重跑的 LOOP

> 状态：**成稿，真模型一节待补**。4 篇 10 章。2026-12-10 用镜像 `ghcr.io/tencent/loopforge:0.4.5` 跑通脚本版流程，运行 `run-1796903229187441034`，状态 `succeeded`。没有厂商密钥。`executorId=mock` 被接口拒绝。真模型主路径是 Claude Code（`executorId` 为 `claude`），Codex 是可选替代。两版都只有导入文件，实跑表在第 2 章，还是空的。

署名只用虚构名林舟。

bookId 是 `loopforge`。站点路径 `/loopforge/`。英文版还没有，英文书架只链到中文。

## 定位

星帆出海要交付一个只读的运维检查，而不是再对编程 Agent 说一句「做完」。LoopForge 编排 Claude Code、Codex、CodeBuddy 这些 CLI，自己提供角色、沙箱、人工关口和运行记录。这本书用同一条九步 LOOP 讲两件事：没有密钥时怎么把流程跑完，以及在自托管 runner 上把同一张图换成 Claude Code。Codex 是可选替代。

## 读者

要在自己的机器上把编程 Agent 收成固定流程的人。你写过脚本，还没把「审批」和「再试一次」做成运行上的状态。

## 贯穿案例

| 项 | 值 |
| --- | --- |
| 平台 | 星帆出海，项目 id `starsail` |
| 工程师 | 林舟，登录名 `linzhou` |
| 需求 | 为运维值班交付只读健康检查。外部编号 `PROJ-123` 只是占位 |
| 示例仓库 | [demo/ops-check](demo/ops-check/README.md) |
| 流程 | `ops-mcp-delivery` |
| 脚本版运行 | `run-1796903229187441034` |
| 镜像 | `ghcr.io/tencent/loopforge:0.4.5` |
| 源码核对 | `Tencent/LoopForge` 提交 `d648d89`，2026-12-10 |

## 章节

| 章 | 一篇话 | 文件 |
| --- | --- | --- |
| 1 | 对话和 LOOP 各管什么 | [chapters/01-what-loopforge-runs.md](chapters/01-what-loopforge-runs.md) |
| 2 | 把 0.4.5 跑起来，并留下真模型空表 | [chapters/02-stand-up.md](chapters/02-stand-up.md) |
| 3 | 角色上的技能、MCP 和门禁 | [chapters/03-roles.md](chapters/03-roles.md) |
| 4 | 从现有研发流程映射节点、门禁、粒度和三套模板 | [chapters/04-workflow-design.md](chapters/04-workflow-design.md) |
| 5 | 凭据、重试、跟踪器和 mermaid | [chapters/05-credentials-and-edges.md](chapters/05-credentials-and-edges.md) |
| 6 | 团队分工、审批协作和推广 | [chapters/06-rollout.md](chapters/06-rollout.md) |
| 7 | 门禁、规格、度量与反模式 | [chapters/07-practice.md](chapters/07-practice.md) |
| 8 | Jira 只回写，以及 Codex 超时 | [chapters/08-field-notes.md](chapters/08-field-notes.md) |
| 9 | 跑完之后怎么改下一版 | [chapters/09-evolution.md](chapters/09-evolution.md) |
| 10 | 附录：节点字段速查 | [chapters/10-node-reference.md](chapters/10-node-reference.md) |

导入与复跑：[demo/README.md](demo/README.md)。

写作规范希望每章不少于 500 行。这八章都短于该数。短的原因是：没有厂商密钥，Claude Code 版没有实跑记录，界面只覆盖这次打开过的页面，没有把同一段运行结果换几种说法再写一遍。



## 这次实际跑了什么

| 步骤 | 结果 |
| --- | --- |
| `./start.sh` 拉取 `ghcr.io/tencent/loopforge:0.4.5` 与 MySQL 8.4 | 平台在 `0.0.0.0:8090` 健康 |
| 注册 `linzhou` 为第一个管理员 | 成功 |
| 自托管 runner `starsail-linux`，版本 0.13.5 | 在线。`nativeSandboxAvailable` 为 false。运行时只有内置 mock 和 terminal |
| 角色执行器设为 `mock` | `400 不支持的 CLI：mock` |
| 脚本版九步，含两道人工关口 | `succeeded`。执行位置是平台 Docker，不是那台 runner |
| Claude Code 版与 Codex 版 | 未跑。主路径是 Claude Code |

工作区后来被回收，再读文件得到 410。产物名称仍在运行记录里。

## 许可

LoopForge 以 MIT 发布，版权声明为 Copyright (C) 2026 Tencent。第三方组件以它仓库里的 `LICENSE` 为准。本书不随仓库分发 LoopForge 源码。与腾讯和 LoopForge 项目方无隶属关系。

元数据以 [`build/books/registry.mjs`](../../build/books/registry.mjs) 为准。
