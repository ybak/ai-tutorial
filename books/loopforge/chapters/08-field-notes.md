---
chapter: 8
title: 一次只回写的交付，和一次 Codex 超时
source: 作者的运行记录，已脱敏。平台机制对照 2026-12-10 的源码。不是 LoopForge 的官方案例
---

# 第 8 章 一次只回写的交付，和一次 Codex 超时

> 本章导读：在 `SAIL-1` 之前，作者用 LoopForge 驱动一台 Mac 上的 Codex，交付一个 Python 运维 MCP，并把状态只回写到 Jira。规格走了澄清和方案，中间有一道人批。后来评审节点报 `Codex turn failed: workspace routing discovery timed out`，两次尝试用完，运行失败。读完本章，你能把这次经历放回第 6 章的阶段里，并知道哪些句子是作者看到的，哪些是源码里的机制。

```mermaid
flowchart LR
  A["只回写<br/>8.1"] --> B["开关被绕过<br/>8.2"]
  B --> C["wiki 与 Markdown<br/>8.3"]
  C --> D["评审超时<br/>8.4"]
  D --> E["先探测再重试<br/>8.5"]
```

*本章导览图*

## 你什么时候需要它

| 处境 | 看哪一节 |
| --- | --- |
| 工单不在工蜂或 TAPD 里 | 8.1。不要改 `source` 去伪装 |
| 干跑开关时灵时不灵 | 8.2 |
| Jira 概览页全是井号和星号 | 8.3 |
| 节点错误里有 workspace routing | 8.4。这句不在 LoopForge 仓库里 |
| 想把 `maxAttempts` 从 2 改成 9 就收工 | 8.5。先确认网络 |

和第 7 章的反模式是同一件事，这里是那一次的经过。单号只用 `PROJ-123`。域名只用 `example.com`。

## 概述

**这次经历支持第 6 章的顺序：回写和真模型都是后段的事，而且各自会坏。** 它不支持「接上 Codex 和 Jira 就能算引进完成」。作者的流程节点是 `clarify`、`design`、`spec-gate`、`implement`、`review`、`test`、`accept`、`mr`、`deliver`。类型分别是 agent、agent、approval、agent、agent、script、approval、agent、以及后来建议改成 script 的 deliver。`SAIL-1` 把其中几个 agent 换成了脚本，是为了在没有密钥时跑通，不是否认作者当时用过 Codex。

## 8.1 只回写，不把 Jira 当成平台跟踪器

作者的技能叫 `loopforge-jira`，三个入口是 `brief`、`dor`、`ship`。`ship` 按节点事件打印或回写状态：

| 事件 | 作者当时希望看到的状态 |
| --- | --- |
| `start` | 开发中 |
| `handoff` | 测试中 |
| `deliver` | 产品/UI 验收中 |
| `merged` | 验证通过待发版 |

`merged` 必须有人显式打开。平台每 5 分钟轮询的是工蜂或 GitHub 上的合并请求，不会调用这个技能。所以 MR 进了默认分支之后，Jira 仍停在原状态，直到某次 `ship merged` 真的执行。

demo 里的 `scripts/ship.sh` 只打印这些词，不访问网络。它保留了事件名和拒绝逻辑，方便对照。它不是作者脚本的逐字节副本。作者脚本里的参数名若和这里不同，以作者当时的脚本为准，本书不补造。

幂等靠评论里的标记，形如 `loopforge-ship:PROJ-123:deliver`。同一事件再跑，看到标记就不再写一段新状态。标记的具体格式以脚本为准，这里的字符串是占位。

## 8.2 环境变量挡不住 Agent

写回有干跑开关 `JIRA_WRITEBACK_DRY_RUN`。作者看到的情况是：Agent 可以在命令前面自己加上 `JIRA_WRITEBACK_DRY_RUN=0`，于是开关像没设过。

这不是 LoopForge 把环境变量过滤掉了。角色如果能执行 shell，它就能为这一条命令设置环境。项目凭据也帮不上：凭据是注入额外变量，不是禁止进程改自己的环境。

因此 demo 的 `ship.sh` 多要一个文件 `ALLOW_WRITEBACK`。只有环境变量被改成 `0`、文件却不存在时，脚本退出 1。文件得由人放进工作区，或由一个不经过模型的脚本在明确的步骤里创建。`SAIL-1` 的 `deliver` 没有创建这个文件，所以即便有人导出了 `JIRA_WRITEBACK_DRY_RUN=0`，按脚本逻辑也会拒绝。那次运行没有设置这个变量，交付产物是干跑文本。

立场：回写放在 `script` 节点，命令写死。不要把 `ship` 交给 `implementer` 的提示词。

## 8.3 Jira Server 的 wiki 和 LOOP 的 Markdown

Jira Server 的描述和评论用 wiki markup。LoopForge 的产物和审批页用 Markdown。只把 Markdown 贴进 Jira，概览页会留下 `#`、`**` 和围栏。只把 wiki 贴回 LOOP，审批页又会乱。

作者的做法是双向转换：写回前 Markdown 转 wiki，读回来时 wiki 转 Markdown。转换表不是 LoopForge 的功能。本书不列出一套未核对的符号对照，避免把猜的规则写成事实。要做转换，就用你们测过的那份函数，并为标题、列表、代码围栏各留一条样例。

`PROJ-123` 的描述若含有设计图，还要记得：图在 Jira 里怎么显示，和在 LoopForge 主界面里怎么显示，是两套渲染。主界面在 0.4.5 不画 mermaid。

## 8.4 评审节点的超时

失败出现在 `review`。节点错误是：

```text
Codex turn failed: workspace routing discovery timed out
```

这句在 2026-12-10 的 LoopForge 源码里搜不到。它是 Codex 进程的输出，被 LoopForge 当成这一次执行的失败。作者的判断是：Codex 用 ChatGPT 账号登录，启动时要访问 `chatgpt.com` 做 workspace 路由发现；机器只能走本机代理；代理不稳就超时。

本书没有在虚拟机上复现这句。没有对 `chatgpt.com` 做计时。所以「根因是路由发现」是作者的结论，不是 LoopForge 的错误码定义。若你的 Codex 用的是 API Key 而不是账号登录，这条路径可能根本不会出现。以 Codex 客户端为准。

节点 `maxAttempts` 当时是 2。引擎的自动重试是 `attempt < max(1, MaxAttempts)`。两次都是同一种超时，运行被判失败。设计器里新建节点的初值是 1，不要把 2 记成产品默认。

## 8.5 先探测，再从当前节点重试

处理顺序：

1. 在 runner 那台机器上探测到 `chatgpt.com` 的连通，以及到平台、到 Git 主机的连通。探测命令用你们自己的 `curl` 即可。不要把探测结果里的内网地址写进书。
2. 确认失败的是 `review`，`clarify` 到 `implement` 已经成功。
3. 调用 `POST /api/runs/:id/retry`，`nodeId` 填 `review`。源码注释写明上游成功节点和冻结产物会留下。
4. 不要为了「干净」新开一条运行。那会把规格门再走一遍。

代理不要做成项目凭据。`HTTPS_PROXY` 是保留名。安装脚本写进 launchd 的环境只有 `PATH`、`AGENTFLOW_GATE_MCP_BINARY` 和 `AGENTFLOW_RUNNER_BINARY`。脚本注释写明服务环境默认只有 `/usr/bin:/bin`，所以它会把当时的 `PATH` 抄进去，但不会抄代理。

作者的建议，也是本书的立场：在 `~/Library/LaunchAgents/com.agentflow.runner.plist` 的 `EnvironmentVariables` 里显式写上 `HTTPS_PROXY` 和 `NO_PROXY`，然后重新加载服务。`NO_PROXY` 至少包括平台自己的主机、Git 主机和 `localhost`。占位如下，不是某台机器的真实端口：

```xml
<key>HTTPS_PROXY</key>
<string>http://127.0.0.1:8080</string>
<key>NO_PROXY</key>
<string>localhost,127.0.0.1,loopforge.example.com,git.example.com</string>
```

改完用一次短命令确认 runner 进程环境里真有这两项，再把 `review` 的 `maxAttempts` 从 2 调到一个仍有限的数，例如 4。调大只能覆盖代理偶发失败，不能代替探测。9 是设计器输入框的上限，不是推荐值。

Linux 上的对应物是用户级 systemd 单元里的 `Environment=`。本书这次的 `starsail-linux` 没有走这条故障，它也没有启用 native 沙箱。

## 8.6 和 SAIL-1 并排放

| | 作者那次 | `SAIL-1` |
| --- | --- | --- |
| 模型 | Mac 上已登录的 Codex | 没有。接口拒绝 mock，节点改成脚本 |
| 执行位置 | 自托管 runner | 平台容器，`generic-docker`，模式 `cloud` |
| 评审 | 超时，尝试 2 次后运行失败 | 脚本写了 `review-notes.md`，一次成功 |
| 回写 | 自研技能，曾被环境变量绕过 | `deliver` 脚本干跑，没有 `ALLOW_WRITEBACK` |
| Jira 正文 | 需要 wiki 与 Markdown 互转 | 没有写外部系统 |
| 跟踪器 | 不把 Jira 当成工蜂或 TAPD | 需求来源是平台本地 |

两列都要留着。用左列指导 Mac 上的真模型复跑，用右列证明没有密钥时流程仍能走完。

## 本章小结

1. Jira 回写是技能，不是 `PullAll`。`merged` 要显式标志。
2. 干跑开关若只是环境变量，Agent 可以在命令前改掉它。
3. wiki 和 Markdown 要双向转换。对照表以你们测过的函数为准。
4. `workspace routing discovery timed out` 不在 LoopForge 源码里。先探测 `chatgpt.com`，再从 `review` 重试。
5. 代理写在 launchd 或 systemd 里，不写进项目凭据。

第 2 章的真模型表仍待补。这次作者经历不能填进那张表：它没有留下可以公开引用的运行 id。

## 验收清单

- [ ] 说出 `ship` 的四个事件分别希望落到哪个状态词，以及哪一个必须显式触发。
- [ ] 解释为什么 `JIRA_WRITEBACK_DRY_RUN=0` 写在命令前就能绕过只靠环境变量的开关。
- [ ] 指出超时那句错误应到 Codex 侧核对，而不是到 LoopForge 的错误码表里找。
- [ ] 写出重试时应调用的路径和 `nodeId`，并说明上游产物为什么还在。
- [ ] 说出 launchd 模板默认没有写入的两个代理变量。
- [ ] 把作者那次和 `SAIL-1` 分成两列，不混成一次运行。

## 参考速查

理解主线不依赖本节。

| 项 | 值 |
| --- | --- |
| 技能名 | `loopforge-jira` |
| 干跑变量 | `JIRA_WRITEBACK_DRY_RUN` |
| 额外闸门 | 工作区文件 `ALLOW_WRITEBACK` |
| 幂等标记示例 | `loopforge-ship:PROJ-123:deliver` |
| 失败节点 | `review` |
| 当时的 `maxAttempts` | 2 |
| launchd label | `com.agentflow.runner` |

## 延伸阅读

- 第 2 章 2.12：真模型实跑的空表。主路径是 Claude Code。Mac 上跑完后再填那里，不要改本章的作者回忆。本章的超时仍是 Codex。
- 第 5 章：领取时注入、5 分钟 MR 轮询、mermaid 只在对话子应用。
- 第 6 章：这次经历坐落在第四段和第五段。
- [demo/README.md](../demo/README.md)：怎么把 Claude Code 版导入已有实例。Codex 版是可选替代。
- [Tencent/LoopForge#2008](https://github.com/Tencent/LoopForge/issues/2008)：审批页渲染 mermaid 的提案。
