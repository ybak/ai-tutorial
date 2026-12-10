---
chapter: 1
title: LoopForge 跑的是交付，不是一次对话
source: README.zh-CN.md（含页首标语，2026-12-10 核对 main）；docs/deployment.md；internal/domain/workflow.go（核对提交 d648d89，2026-12-10）
---

# 第 1 章 LoopForge 跑的是交付，不是一次对话

你大概已经在用 Codex、Claude Code 这一类编程 Agent。需求来了，你丢过去一句「把这个需求做完」。有一回它做得挺好：先说要改哪些文件，再改代码，测试跑完，合并请求也开好了。

下一回就换了一副样子。它觉得方案太明显，直接改仓库，方案一个字没留下。测试被它用一句话带过，说「本地跑过了」，仓库里找不到那条命令，也没有退出码。评审是它自己看自己的改动，挑了两句措辞就算通过。

还有一种更安静的情况：做到一半停住。上下文满了，或者网络断了，窗口不再往下走。群里没有人收到「这单还挂着」。

自己的小项目，这样过得去。你记得上次停在哪，漏了就再补一句。团队交付不行。值班的人一换，没人说得清方案有没有被看过，测试是真的跑了，还是模型觉得自己跑了。

官方文档把这个差别收成一句：「做演示没问题，但团队交付不能这样。」这句话在 [README.zh-CN.md](https://github.com/Tencent/LoopForge/blob/main/README.zh-CN.md) 的「为什么需要 LoopForge」，2026-12-10 核对过。

## 从想法，到合入的代码

LoopForge 页首图上的那句，从这里说起：「LoopForge —— 从想法，到合入的代码。」（同一篇 README 的页首图替代文字，2026-12-10 核对。）

后面半句的意思是：在一间隔离环境里和编程 Agent 一起把事做完，步骤事先定好，关键的地方等人点头。想法从门口进去，合入的代码从门口出来。

它不是又一个编程 Agent，而是包在这些 Agent 外面的一层。你继续用 Codex 或 Claude Code 改仓库。LoopForge 管它们外面的事：这一步谁来做，在哪间隔离环境里做，按什么顺序做，做到哪一步必须停下来等人。装在你自己的机器上，MIT 开源。

一次交付被拆成固定的几步。关键的几步会停住，这一停叫人工关口（Human-in-the-Loop）。人看完这一步留下的东西，点头才往下走。看不合适，就打回前面某一步重做。某步失败了，也可以只重跑那一步，前面已经做成的记录还在。

谁来做，靠角色分开。写方案的、写代码的、做评审的，各有各的提示词。实现的那个角色不给自己的代码盖章。命令跑在沙箱（sandbox）里。沙箱是一间隔离的工作环境：仓库检出来，改动发生在里面。

一种做法你验证过，确实能从想法走到合入，就把它存成 LOOP。LOOP 是一套可复用的交付流程，由编程 Agent、写死的脚本和人工关口串起来。脚本就是那条真命令，比如跑测试，退出码说了算。下一个同类需求照着同一条 LOOP 走，评审和验收都编在里面。

官方引言里有一句原话：「LoopForge 负责它们外面的角色、沙箱、检查点和留痕」（同一篇 README 的引言，2026-12-10 核对）。「它们」就是那些编程 Agent CLI。检查点就是某一步停下时留下的记录，下次打开运行，能看见做到了哪。

## 把它想成一张交接清单

交接清单上的每一格事先印好。上一格交出来的东西过了，这一格才动手。没过就退回，半成品送不到下一格。LOOP 就是这样一张清单。步骤写死，每交一棒留下产物。人只在标了「停」的格子出现。

最常见的一条路是这样：

```mermaid
flowchart LR
  A["需求"] --> B["方案"]
  B --> C["人确认"]
  C --> D["实现"]
  D --> E["测试"]
  E --> F["人验收"]
  F --> G["合入"]
```

*一张交接清单。人确认和人验收是停下来等你的两格*

需求进来，先有方案，人点头，再写代码。测试是一条真命令。人再看一次，然后才合入。跳过方案、自己评审自己、测试只停在嘴上，这三件事分别被方案、另一个角色的评审和测试命令挡住。

## 两种用法，先记两句

方案还没定，仓库还在摸，改两行就想看结果，就和 Main Bot 对话。Main Bot 是工作台里接需求的入口：你把事情说给它，它按需打开沙箱，检出仓库，把活分给角色。

阶段已经固定，每个需求都要同一套评审、测试和签字，就运行 LOOP。两条路可以接在同一次需求上。先用对话把问题摸清，再把验证过的做法存成 LOOP。细的对照留在本章后面，这里先记这两句。

## 这本书陪你走完的那一次

后面各章用的是同一次交付。星帆出海的运维值班需要一次只读的健康检查：问一句服务还在不在，只把健康状态交还给人。

交出去的是一个 Python 写的运维 MCP。MCP 是外部工具调用服务的一种协议，协议细节在 MCP 书里。本书只讲怎么把这个服务交到合入。负责这件事的工程师叫林舟。星帆出海和林舟都是本书虚构的例子，用来把各章串成同一次交付。

路分四段。

1. 装起来。在自己的环境里把 LoopForge 跑起来，先确认它真的会在该停的地方停下来等人。
2. 画流程。把上面那张交接清单画成这个团队自己的流程：谁写方案，谁写代码，谁评审，测试跑哪条命令，哪两站必须人点头。
3. 推广到团队。下一个人不用去翻林舟的聊天记录，也能按同一张清单把同类需求交出去。
4. 跑完，再改。真的跑一次。中间会失败。失败了从断掉的地方重来。跑通之后改这张清单，让下一次少踩同一个坑。

名字、仓库地址和流程编号，本章后面有一张表把它们写死。走到那里再对。先把问题带进下面的导读：什么时候对话，什么时候把做法存成 LOOP，以及这次健康检查在本书里最后要长成什么样。

> 本章导读：引子里的运维健康检查，在本书里收成一条固定需求。星帆出海要交付一个 Python 运维 MCP，工作项用占位编号 `PROJ-123`，仓库是 `https://git.example.com/starsail/ops-mcp`，基线分支是 `main`。林舟不再对 Codex 说一句「把这个服务做完」。他要把澄清、方案、规格确认、实现、评审、测试、人工验收、合并请求和交付回写收成同一条 LOOP，下一次同类需求还走这条路。读完本章，你能说出对话和 LOOP 各管哪一类活，也能把后面各章要落地的名词先对上号。

下面这张图是本章的阅读地图。产品本身怎么从需求走到合入，就是上面那张交接清单。

```mermaid
flowchart LR
  A["PROJ-123<br/>运维 MCP"] --> B["对话还是 LOOP<br/>1.2"]
  B --> C["角色分开<br/>第 3 章"]
  C --> D["九个节点<br/>第 4 章"]
  D --> E["凭据与规格门<br/>第 5–6 章"]
  E --> F["Jira 只回写<br/>第 7 章"]
  F --> G["失败从当前节点重试<br/>第 8–9 章"]
```

*本章导览图*

## 你什么时候需要它

引子里先记了两句：方案还没定，就和 Main Bot 对话；步骤已经固定，就跑 LOOP。真要选的时候还有第三种。人已经坐在 Codex、Claude Code 或 CodeBuddy 的终端里，只想改当前目录，就继续用那个 CLI。

三种处境，三种选择。选错了，后面的评审、凭据和回写会跟错地方。

| 你现在的处境 | 选择 | 先读 |
| --- | --- | --- |
| 还在摸一个仓库，改两行就想看 diff，方案还没定 | 和 Main Bot 对话。它按需打开带仓库的沙箱，把项目角色当子 Agent 叫出来 | 本节和 1.2 |
| 每个需求都要过同一套评审、测试和签字，漏一步就算没交付 | 把做法存成 LOOP，引擎按节点推进 | 1.3，然后第 4 章 |
| 人已经坐在 Codex、Claude Code 或 CodeBuddy 的终端里，只想让它改当前目录 | 继续用那个 CLI。LoopForge 不替代它 | 1.4 |

`PROJ-123` 属于第二种。运维 MCP 要有人看过规格才能写代码，评审不能由实现者自己盖章，测试是一条固定的 pytest 命令，验收要人点头，Jira 只允许回写状态、不允许让模型改卡的描述。这些约束不是一次提示词能守住的。

和已经读过的书接上：LangChain 书把一次售后写成可暂停的图（→ langchain 书）；MCP 书讲工具协议本身（→ mcp 书）。本书讲的是另一层：编程 Agent CLI 外面的角色、沙箱、检查点和留痕。运维 MCP 是这条 LOOP 的交付物，不是本书要重新讲一遍的协议。

## 概述

引子里的两句话，收成一句可以照着做的话。**业务上推荐优先用 LOOP 交付已经定型的做法，用对话探索还没定型的做法。** 官方 README 把这两条路并排放在同一套需求上：无论改动来自对话还是 LOOP，都要能追溯到原始需求。

LoopForge 是可自主部署的团队工作台，MIT 许可，版权声明写的是 Copyright (C) 2026 Tencent。干活的是编程 Agent CLI。2026-12-10 读取的中文 README 列出的执行器是：CodeBuddy、Codex、Claude Code、OpenCode、Cursor CLI、Antigravity、Kimi Code、Pi、DeepSeek Harness、ZCode。LoopForge 负责它们外面的部分：谁来做、在哪个沙箱里、按什么顺序、经过哪些检查、由谁签字。

模块名和变量前缀在 1.8。本书核对的提交在 1.17。

## 1.1 贯穿案例只认这一套名字

引子里只讲了这件事本身。从这里起名字写死：后面每一章都回到同一张卡、同一个仓库、同一条 LOOP。禁止各章另起项目名或单号。下面两张表是查阅用的。交接清单上的格子，到这里才换成固定的节点 id。章末验收会回来用这张表。

| 项 | 值 | 说明 |
| --- | --- | --- |
| 平台 | 星帆出海 | 与书架其他书同一虚构平台 |
| 工程师 | 林舟 | 虚构名，不是某次运行的真实操作者 |
| 工作项 | `PROJ-123` | 占位编号。不是真实 Jira、工蜂或 TAPD 的键 |
| 标题 | 为运维值班交付只读 MCP | 需求一句话 |
| 仓库 | `https://git.example.com/starsail/ops-mcp` | 占位主机名 |
| 基线分支 | `main` | 需求上可另指定 `baseBranch`，见第 9 章 |
| 继续开发分支示例 | `release/2026.12` | 只在第 9 章讲「按需求指定基线」时使用 |
| LOOP | `ops-mcp-delivery` | 项目内流程 id，本书自拟，不是上游内置模板 id |
| 沙箱配置 | `ops-native` | `driver` 存的是 `native`，不是 `native-mac` |
| 执行机器 | macOS 上的自托管 runner | 安装脚本用 launchd，label 为 `com.agentflow.runner` |
| 执行器 | Codex，本机已登录 | 登录路径会访问 `chatgpt.com`，见第 8 章 |
| 平台地址 | `https://loopforge.example.com` | 占位。安装默认监听 `0.0.0.0:8090` |
| Jira | `https://jira.example.com` | 只回写。LoopForge 不内置 Jira 适配器，见第 7 章 |
| 凭据名 | `ops-mcp-runtime` | 变量 `OPS_MCP_TOKEN`。不能用保留名，见第 5 章 |

节点 id 全书固定，顺序也不换：

| 顺序 | id | 类型 | 这一步留下什么 |
| --- | --- | --- | --- |
| 1 | `clarify` | `agent` | 澄清记录，对应 OpenSpec 的 proposal 素材 |
| 2 | `design` | `agent` | `design.md`、`specs/`、`tasks.md` |
| 3 | `spec-gate` | `approval` | 人确认规格，或打回 `design` |
| 4 | `implement` | `agent` | 代码与变更说明 |
| 5 | `review` | `agent` | 独立评审意见。失败案例出在这一节点 |
| 6 | `test` | `script` | pytest 的退出码和日志 |
| 7 | `accept` | `approval` | 人工验收 |
| 8 | `mr` | `agent` | 合并请求链接。合入状态靠轮询，见第 9 章 |
| 9 | `deliver` | `script` | 调用回写脚本。不让模型自己拼命令，见第 7 章 |

角色名也固定：澄清 `clarifier`，方案 `designer`，实现 `implementer`，评审 `reviewer`，合并请求 `releaser`。`spec-gate` 和 `accept` 是人工关口，不绑角色提示词。`test` 和 `deliver` 是脚本，不绑角色。这是本书按源码字段做的分工：`WorkflowNode.Type` 的注释写的是 `agent, script, approval, sop`（`internal/domain/workflow.go`）。`taskPrompt` 给审批节点问人「需要确认什么」；角色节点的任务说明来自角色的 `prompt`，这个字段对角色节点不读。

## 1.2 对话和 LOOP 不是两套产品

官方 README 的对照可以收成一张决策表。两种方式都挂在同一条需求上。

| | 与 Main Bot 对话 | 运行 LOOP |
| --- | --- | --- |
| 适合 | 探索、快速修复、反复迭代 | 阶段固定、需要签字的可重复交付 |
| 怎么跑 | 按需打开对话工作区（带项目仓库的 Docker 沙箱），项目角色作为子 Agent | 引擎顺序执行 Agent、脚本、人工关口和子 LOOP。每次运行有独立沙箱 |
| 人怎么插手 | 回复中途排队或发送「引导」；对话里暂停、恢复或接管正在运行的 LOOP | 在人工关口审批；打回指定环节；从任意节点重试或重跑 |
| 交付物 | PR/MR，或 `mode=direct` 直推共享分支 | 文档、代码或 PR，以及每个节点的产物和日志 |

`PROJ-123` 的探索可以发生在 LOOP 之前：林舟先在对话里问「现有健康检查接口长什么样」。一旦决定「每个运维 MCP 都要先过规格门」，就切换到 `ops-mcp-delivery`。Main Bot 可以启动、暂停和接管 LOOP，两条路可以接在同一次需求上。不要为了「显得自动化」把还在探索的问题硬塞进审批节点。

对话工作区的细节在 `docs/conversation-workspaces.md`。传入 `workspaceRunId` 时，可以把对话绑到已有 LOOP 工作区，条件包括同一项目、同一执行机器。只读成员（viewer）不能借这个绑定去写仓库。本书不把对话工作区当主线，只在它影响重试和凭据时再引用。

```mermaid
flowchart LR
  Q["需求还在变？"] -->|是| Chat["Main Bot 对话"]
  Q -->|否，阶段已固定| Loop["运行 ops-mcp-delivery"]
  Chat --> Same["同一条 PROJ-123"]
  Loop --> Same
  Same --> Trace["运行记录、产物、成本"]
```

*对话和 LOOP 汇合到同一条需求*

## 1.3 LOOP 的五种步骤，案例只用其中三种

README 把节点写成五类。源码里的存储类型和设计器上的名字不完全是同一个词，第 4 章会把这个差别摊开。这里先建立读者能在界面上对上的名字。

| 界面上的名字 | 作用 | `PROJ-123` 用不用 |
| --- | --- | --- |
| Agent | 一个角色：提示词、执行器、模型、规则、Skills、MCP | `clarify`、`design`、`implement`、`review`、`mr` |
| 脚本 | 确定性的 Shell 或 Python。构建、测试、Lint、生成报告 | `test`、`deliver` |
| 人工关口 | 暂停，等人看产物后放行，或打回 | `spec-gate`、`accept` |
| 子 LOOP | `type` 为 `sop`，`sopWorkflowId` 指向另一条流程 | 这条主路径不用。测试若要复用别的团队的回归 LOOP，再加 |
| 预览构建 | 构建静态站点并归档 | 运维 MCP 不是静态站点，关闭。源码里它被注入成一个 Agent 节点，见第 4 章 |

每个节点声明自己的产物和依赖。依赖完成后引擎推进下一步。失败可以打回到前面的步骤。运行可以暂停，可以重试失败步骤，也可以从任意节点重跑。重试保留已成功的上游节点和它们当时冻结的产物，这是第 8 章处理 Codex 超时的依据，不是本书的发挥。`internal/engine/run_ops.go` 里 `Retry` 的注释写明：从选定节点重开，保留原运行、已成功的上游节点和冻结产物。

内置流程有四条，README 称为通用后端、通用前端、通用缺陷修复、通用产品方案。它们是平台维护的只读蓝图，复制到项目后才能改、才能跑。`ops-mcp-delivery` 不直接改这些蓝图。林舟可以复制「通用后端」当起点，再改节点 id 和角色。复制之后它就是项目 LOOP，沙箱和凭据绑在项目上。通用模板上直接绑执行机器会被拒绝，错误文案是「请在项目 LOOP 中绑定执行机器」（`ValidateWorkflowRunnerBindings`）。

## 1.4 它不替代 Codex，也不替代 Jira

把边界先说死，后面的章节不再各写一遍「我们没接上什么」。

| 没有接上的 | 源码或文档里的事实 | 本书怎么处理 |
| --- | --- | --- |
| 编程 CLI 本身 | LoopForge 编排 CodeBuddy、Codex、Claude Code 等，不重写它们的提示词协议 | 第 8 章只写 Codex 在本机登录时观察到的失败句，该句不在 LoopForge 仓库里 |
| Jira | 工作项同步代码路径是 GitHub、工蜂、TAPD，不是 Jira | 第 7 章的 `loopforge-jira` 是作者自研 skill，不是平台 API |
| 工蜂 / TAPD / GitHub 的具体 MCP 工具名 | 绑定按 URL、名称和请求头解析 | 不编造 `create_mr` 这类工具名 |
| Dify、n8n、Flowise | README 的立场：那些是通用自动化；LoopForge 做的是带仓库的软件交付 | 本书同意这个边界，不把节点画成通用 HTTP 节点教程 |
| LoopForge Local | `loopforge-cli` 已计划下线，不再加功能、不再发新版本。平台版继续迭代 | 不把 Local 的 Classic / Portable 工作流写成必做步骤 |
| 企业微信、飞书、钉钉 | `docs/im-channels.md` 有渠道说明。群机器人 webhook 是通知，不是 MR 合并回调 | 第 9 章只用来对照「什么叫 webhook」 |
| 模型额度和厂商密钥 | 平台不附带模型额度。体验 LOOP 只有脚本和人工审批，不需要 Key | 本书不提供可用的 Key，示例值一律是占位 |

体验路径可以在没有模型 Key 的安装上走通，而且应该先走通，用来确认账号、数据库和页面是活的：

1. 安装完成后，第一个注册账号成为管理员（`docs/deployment.md` 的 Accounts 一节；已有管理员或配置了 `AGENTFLOW_PLATFORM_ADMINS` 时，浏览器不再提供这次初始化）。
2. 切换到体验项目，打开流程模板里的「平台验收 · 脚本与审批」。
3. 运行。脚本生成报告，审批节点等待。
4. 在「待我确认」或运行详情里通过。

`PROJ-123` 不能停在体验 LOOP 上。体验流程没有仓库、没有 Codex、没有项目凭据。它只证明引擎会停在人工关口。

## 1.5 一次安装在机器上留下什么

快速开始在 README 里是三行。本书第 2 章会把每一步的失败模式补上，这里先固定命令，避免后文各写各的。

```bash
git clone https://github.com/Tencent/LoopForge.git
cd LoopForge
./start.sh
```

`./start.sh` 拉取 `compose.yaml` 里钉住的 GHCR 镜像，不在本地构建。`bash scripts/install.sh` 与它相同。安装脚本检查 Docker、Compose、Python 3 和 curl。`LOOPFORGE_YES=1` 接受安装提示。国内拉 `ghcr.io` 不稳定时，脚本会探测南京大学镜像 `ghcr.nju.edu.cn`，只有官方 manifest 摘要和镜像源摘要一致才改用镜像源，并且仍把镜像标回 `compose.yaml` 里的原名。`MIRROR=ghcr.io` 固定走官方源，`MIRROR=ghcr.nju.edu.cn` 固定走南京。这个选择不写入 `.env`。

服务默认监听 `0.0.0.0:8090`。云主机上，安装脚本会尝试从云厂商元数据服务读公网 IP 并打印。`LOOPFORGE_BIND=127.0.0.1` 可以只听本机。`AGENTFLOW_ALLOW_SIGNUP` 默认允许注册；对不可信网络要设为 `false`。文档写明：已登录用户可以读取实例内各项目的数据，这不是不可信多租户的隔离边界。星帆出海若把 `loopforge.example.com` 暴露到团队以外，先读 `docs/deployment.md` 的账号一节，而不是先跑 `PROJ-123`。

项目凭据的加密密钥也在这一步落下。安装脚本和 `./start.sh pull` 在 `.env` 里没有 `AGENTFLOW_PROJECT_CREDENTIAL_KEY` 或值为空时会写入一把；已有非空值会保留。自定义部署要用 Base64 编码的 32 字节随机数，文档给的生成命令是 `openssl rand -base64 32`。密钥缺失时，写凭据的 HTTP 状态是 503，第 5 章展开。

## 1.6 本书的事实层和立场层

事实层只写在源码或官方文档里能指到文件的句子，并带核对日期 2026-12-10。作者的运行经验单独成段，标题或段首会出现「这次运行」或「作者的 skill」。两边不要混成「官方支持 Jira」。

| 层 | 例子 | 读者怎么用 |
| --- | --- | --- |
| 源码事实 | 节点 `type` 含 `agent`、`script`、`approval`、`sop`；领取任务时才解密项目凭据 | 可以拿去对 JSON 和接口 |
| 官方文档事实 | `./start.sh`、默认端口 8090、执行器表 | 可以拿去安装 |
| 作者运行 | review 节点出现 `Codex turn failed: workspace routing discovery timed out`；`maxAttempts` 配成 2 后运行失败 | 用来排障，不代表错误字符串定义在 LoopForge 里 |
| 本书立场 | 回写 Jira 的脚本放在 `script` 节点，不放在 Agent 节点里让模型拼命令 | 这是建议。平台允许你把同一条命令交给 Agent |

立场只在能减少一次真实故障时出现。第 7 章的立场是：安全开关不能只靠环境变量，因为 Agent 可以在命令前面加上 `JIRA_WRITEBACK_DRY_RUN=0`。第 8 章的立场是：runner 的 launchd 要显式带上 `HTTPS_PROXY` 和 `NO_PROXY`，因为安装脚本生成的 plist 只写入 `PATH` 和两个 `AGENTFLOW_*` 变量。

代码块若来自源码，会写文件路径。JSON 示例若是本书为 `ops-mcp-delivery` 拟的，会写「未导入运行中的 LoopForge」。字段名与 `internal/domain` 的 json 标签对齐；多出来的键不要自行添加。

## 1.7 读完全书时这条需求长什么样

九章之后，`PROJ-123` 应该处于下面这个可核对的状态。它是验收用的终点，不是本章就要做完的操作。

| 检查 | 期望 |
| --- | --- |
| 需求 | 平台上有一条工作项，标题与上表一致，仓库指向 `ops-mcp`，`baseBranch` 为空时走仓库默认分支 |
| LOOP | 项目内有 `ops-mcp-delivery`，九个节点 id 与上表一致，状态可以是 `published` |
| 规格门 | `spec-gate` 在 `design` 的产物齐了之后才等待人；人拒绝时 `rejectTo` 回到 `design` |
| 测试 | `test` 的脚本不调用模型 | 
| 凭据 | 服务端配置了 32 字节密钥；`OPS_MCP_TOKEN` 不出现在任务快照的明文里，领取时才注入 |
| 回写 | `deliver` 是脚本节点；干跑开关不依赖模型能改写的环境变量前缀 |
| 失败 | review 因网络失败耗尽尝试后，从该节点重试，`clarify` 到 `implement` 的产物还在 |
| 图 | 主 Web 的 Markdown 预览把 mermaid 代码块当源码显示。对话子应用能画图。上游 issue 2008 与 PR 2009 在推进预览弹窗里的渲染，2026-12-10 两者都是打开状态 |

## 1.8 界面叫 LOOP，源码叫 Workflow

林舟在页面上保存的是一条 LOOP。`PUT /api/workflows` 写入的结构体叫 `WorkflowDefinition`。子流程节点的 `type` 是 `sop`，字段是 `sopWorkflowId`。同一套概念有三层名字，写 JSON 时用源码的名字，跟同事说话时可以用界面的名字。

| 你听到的 | 源码里的词 | 不要写成 |
| --- | --- | --- |
| LOOP、流程模板 | `WorkflowDefinition`，路由前缀 `/api/workflows` | 自造 `loopId`。id 就是 `id` |
| 发布 | `POST /api/workflows/:id/publish` | 把 `status` 手改成 `published` 就当发布完成。测试里直接提交已发布状态会得到 400，以 `workflow_reject_target_test.go` 为准 |
| 子 LOOP | 节点 `type: "sop"` | 节点类型写成 `subloop` 或 `child` |
| 角色 | `AgentDefinition`，路由在 agents 相关接口 | 把角色叫做 node。节点只是引用 `agentId` |
| 执行机器 | Runner。安装脚本里的服务名仍是 `com.agentflow.runner` | 把 runner 写成沙箱。沙箱是 `SandboxProfile` |
| 轻量隔离 | `driver: "native"`。darwin 上解析为 `seatbelt`，linux 上解析为 `bwrap` | `native-mac`。那是口语，不是枚举值 |

历史包名是 `agentflow`，`go.mod` 第一行的模块路径也是这个词。很多环境变量、错误文案和保留 MCP 标识仍然带 `AGENTFLOW_` 或 `agentflow-platform`。写配置时不要把产品名和变量前缀强行统一成一个词，以源码字符串为准。升级文档会同时出现 `LOOPFORGE_*` 和 `AGENTFLOW_*`。例如公开地址在新名字里是 `LOOPFORGE_PUBLIC_URL`，部署表里仍能看到它对应旧名 `AGENTFLOW_PUBLIC_URL`。改 `.env` 时以 `docs/deployment.md` 那张对照表为准，不要只全局替换产品名。

版本和修订是两套整数。`version`、`revision`、`publishedRevision` 都在 `WorkflowDefinition` 上。运行开始后，节点、边、沙箱快照写进这次 run 的 `workflowSnapshot`。事后改模板，不会改已经跑起来的那一版。凭据是例外：快照冻结的是凭据 id 列表 `projectCredentialIds`，不是密文。值在 runner 领取任务时现读，第 5 章单独讲。统计标签 `metricCategory` 的注释写明：run 创建时随快照冻结，历史执行不受后续编辑影响。

修订列表在 `GET /api/workflows/:id/revisions`，某一版在 `GET /api/workflows/:id/revisions/:rev`，恢复是 `POST /api/workflows/:id/revisions/:rev/restore`。这些路由登记在 `internal/httpapi/server.go`。请求体的完整校验以保存函数为准，本书不把未在结构体里出现的键写成必填。

## 1.9 统计标签和角色链是两根轴

`PROJ-123` 是一次需求开发，不是缺陷修复。LOOP 上有两个容易混的标签。

`metricCategory` 回答「需求还是缺陷」。`NormalizeMetricCategory` 把这些写法收成三个值：

| 输入（大小写不敏感，会先 Trim） | 归成 |
| --- | --- |
| `requirement`、`需求开发`、`feature`、`需求` | `requirement` |
| `bugfix`、`bug`、`bug 修复`、`bug修复`、`缺陷修复` | `bugfix` |
| 空字符串以及其他任何字符串 | `other` |

`sopLane` 回答「哪条角色链」。`NormalizeSOPLane` 认识 `product` / `产品` / `prd`，`frontend` / `front` / `前端`，`backend` / `back` / `后端`，`design` / `设计` / `uiux`，`repair` / `fix` / `issue` / `bugfix` / `修复` / `缺陷`，以及 `other`。对不上的也归 `other`。一条需求上可以并列多条角色链。注释写明这两根轴正交：category 不是 lane。

`ops-mcp-delivery` 使用 `metricCategory: "requirement"`、`sopLane: "backend"`。不要因为服务名叫运维就把 category 写成自造的 `ops`。那个字符串会落到 `other`，报表里和其他未分类的 LOOP 混在一起。节点还可以带 `metricStage`：`clarification`、`development`、`testing`，或者 `none` 表示不计入。空字符串表示旧流程、尚未分类。其他字符串在 `ValidateWorkflowMetricStages` 里直接报错。案例里的对应关系：

| 节点 | `metricStage` |
| --- | --- |
| `clarify`、`design`、`spec-gate` | `clarification` |
| `implement`、`review`、`mr` | `development` |
| `test`、`accept`、`deliver` | `testing` |

`spec-gate` 和 `accept` 是等人，不是模型在跑。把它们标进澄清或测试，是为了让耗时统计还能看见「人卡了多久」。若你不想把等待算进阶段，源码允许 `none`。本书选择算进去，因为 `PROJ-123` 的日历时间主要耗在两次人工关口，不算的话报表会假装交付很快。这是立场。源码只提供枚举，不规定审批节点必须用哪个阶段。

## 1.10 同一次需求如果只靠一句提示词，会漏掉什么

引子里用「这回做得好、下回会漏」讲过这件事。下面这张表是本书的立场，把那些漏法收成 `PROJ-123` 上谁来挡住。每一行都能在后面的章节里找到对应的平台机制。

| 只靠一句提示词时常见的漏法 | LOOP 里由谁挡住 | 在哪一章落地 |
| --- | --- | --- |
| 没写规格就开始改仓库 | `spec-gate` 不通过就不进入 `implement` | 第 6 章 |
| 实现者自己评审自己的 diff | `review` 绑定另一个角色 `reviewer` | 第 3 章 |
| 测试「看起来跑过了」，没有退出码 | `test` 是脚本，失败就是节点失败 | 第 4 章 |
| 人还没验收就把卡挪到待发版 | `deliver` 在 `accept` 之后；`merged` 还要显式标志 | 第 7 章 |
| 超时后整单重来，澄清记录丢了 | 从 `review` 重试，上游产物留在同一次 run | 第 8 章 |
| 模型为了「修好回写」自己关掉干跑 | 回写命令写死在脚本节点，不由模型拼前缀 | 第 7 章 |

官方 README 同一节先写了四种常见漏法：跳过方案，忘了跑测试，自己评审自己的代码，做到一半停下而没人发现。紧接着就是引子里那句「做演示没问题，但团队交付不能这样」。`PROJ-123` 就是把这四种漏法落成九个节点。

## 1.11 一次运行在数据里留下哪些层

还没打开第 4 章的 JSON 之前，先记住一次 run 不是「一个日志文件」。源码把定义、快照和节点状态分开。

```mermaid
flowchart TB
  Def["目录里的 WorkflowDefinition<br/>可继续编辑"] --> Snap["run.workflowSnapshot<br/>开跑时冻结"]
  Snap --> Nodes["run.nodes<br/>每个节点的状态和输出"]
  Snap --> Sand["sandboxSnapshot<br/>重试时按它重建环境"]
  Snap --> Cred["projectCredentialIds<br/>只冻结 id"]
  Cred --> Claim["领取任务时解密<br/>第 5 章"]
```

*定义、快照和节点状态*

| 层 | 会不会被后来的编辑改掉 | `PROJ-123` 上的例子 |
| --- | --- | --- |
| 目录里的 LOOP | 会。改完要再发布 | 把 `review.maxAttempts` 从 2 改成 4，只影响新 run |
| `workflowSnapshot` | 不会。重试仍用这一份 | 超时那次 run 的节点列表不变 |
| `sandboxSnapshot` | 写在 run 上，用来在目录里的沙箱已经改了之后仍能重建 | `ops-native` 后来改了环境变量，旧 run 仍按快照 |
| 节点产物 | 成功节点在重试时保留 | `design.md` 还在，不必重跑 `design` |
| 凭据的值 | 不进快照 | 轮换 `OPS_MCP_TOKEN` 后，下一次领取用新值 |

`GroupSOPHandoff`、`SOPCheckpoint` 这一类字段的注释写明它们属于 run 快照，不属于目录模板。看到 JSON 里出现它们，不要复制回 `PUT /api/workflows` 的模板里当配置。以 `workflow.go` 里各字段的注释为准。

## 1.12 阅读顺序和可以跳过的章

| 你的角色 | 建议 | 可以后读 |
| --- | --- | --- |
| 要搭第一条 LOOP 的开发 | 按章号读到第 6 章，用 `PROJ-123` 把规格门走通 | 第 7 章的 Jira、第 9 章的工蜂轮询 |
| 要接执行机器的人 | 第 2 章的账号边界，第 5 章的密钥，第 8 章的 launchd | 第 6 章的 OpenSpec 文件名 |
| 要做回写的人 | 第 7 章。先接受「平台没有 Jira 对象」 | 不必先把九个节点都画完，但回写必须放在脚本节点 |
| 只想确认平台能停下来等人 | 第 2 章的体验 LOOP | 其余章 |

跳读时名词仍以 1.1 的表为准。不要在第 7 章把工作项改成别的编号。

## 1.13 从内置蓝图复制，而不是从空白画布开始

README 说内置 LOOP 是平台维护的只读蓝图，复制到本项目后才能运行和修改。`POST /api/workflows/:id/clone` 是克隆路由。克隆之后的 id、项目 id 以接口返回为准，本书不猜测返回体里有哪些额外字段。

四条内置流程和 `PROJ-123` 的关系：

| 内置流程 | 它假设的交付物 | 对运维 MCP 有没有用 |
| --- | --- | --- |
| 通用后端 | 服务端改动、测试、评审 | 最接近。可以复制后改节点 id |
| 通用前端 | 前端实现和预览 | 不作为主模板。预览构建留空 |
| 通用缺陷修复 | 先复现再改 | `PROJ-123` 的 category 不是 `bugfix`。修 MCP 的缺陷时另开一条，`sopLane` 用 `repair` |
| 通用产品方案 | 文档，不一定绑仓库 | `clarify` 和 `design` 可以借用它的产物习惯，但实现阶段仍然要仓库 |

复制之后立刻做三件事，否则跑起来会在中途才失败。这三件事是后面章节的入口，不是本章的操作步骤。

1. 把沙箱从默认的 Docker 改成项目里的 `ops-native`，或保持 Docker 但接受 Codex 不在你那台 Mac 的登录态里。第 2 章做这个决定。
2. 把节点上的角色换成 `clarifier`、`designer`、`implementer`、`reviewer`、`releaser`。第 3 章写角色上的技能和门禁。
3. 把人工关口的 `rejectTo` 指到真实存在的节点 id。指错会被拒绝保存，测试文件 `workflow_reject_target_test.go` 覆盖了非法打回目标。第 4 章给出边。

体验项目里的「平台验收 · 脚本与审批」不要复制来当 `ops-mcp-delivery`。它的价值是零模型、零仓库，专门证明审批会停。生产形状的 LOOP 至少要有一个 Agent 节点和一个仓库。

## 1.14 需求对象上，本书会碰到的字段

工作项在源码里是 `Issue`。界面可以把它叫做需求。下面这些字段会在后文反复出现，这里先定含义，避免第 9 章才第一次看见名字。

| 字段 | 含义 | 案例里的取值 |
| --- | --- | --- |
| `id` | 平台工作项 id | 由平台生成。不要把 `PROJ-123` 填进这个字段 |
| `title` | 标题 | 为运维值班交付只读 MCP |
| `source` | 来源 | 作者的卡在 Jira。平台同步来源是 `github`、`gongfeng`、`tapd` 或本地。Jira 卡不要伪造成这三者之一 |
| `externalRef` | 外部身份。注释写来源是工蜂或 TAPD | 不填。Jira 编号只出现在自研 skill 的参数里 |
| `baseBranch` | 单仓库时的继续开发分支 | 空，表示走仓库自己的默认分支 `main` |
| `repositoryBranches` | 多仓库时按仓库 id 指定分支 | 本案例只有一个仓库，不用 |
| `deliveryState` | 注释里的取值包含 `merged`、`reopened` | 合并前为空。合入后由轮询更新，不是 Jira 回写更新的 |
| `deliveryMrUrl` | 合并请求链接 | `mr` 节点成功之后才有。主机名仍用 `git.example.com` |

`IdentityBlock` 会把平台工作项 id 写进 LOOP 的输入，并要求 Agent 不要从分支名猜测 TAPD 或工蜂 id。`source` 只有 `tapd` 和 `gongfeng` 会印成对应产品名，其他来源印成「本地」。所以即使有人把 Jira 编号写进标题，身份块也不会把它认成外部跟踪器。这是第 7 章坚持「回写走自研脚本、不走 tracker 同步」的原因。

## 1.15 功能一览里，哪些本章就该知道

README 的功能表很长。和 `PROJ-123` 直接相关的只有几行，其余知道存在即可。

| 方向 | 和本案例的关系 |
| --- | --- |
| 对话工作台 | 探索阶段用。`@` 可以引用角色、技能、需求、LOOP 和仓库 |
| 流程设计器 | 画九个节点。支持失败打回、配置检查、版本历史和发布 |
| 角色 | 提示词、执行器、模型、规则、Skills、MCP、产物和门禁。LOOP 节点和对话子 Agent 共用 |
| 需求到交付 | 支持 PR/MR 状态跟踪、合入检测、共享分支直推。合入检测是轮询，第 9 章 |
| 运行与审批 | 节点状态、工具轨迹、Worker 日志、产物快照。待办集中在「待我确认」 |
| 执行环境 | 平台 Worker、Docker 沙箱，或一台自己的执行机器。案例选最后一种 |
| 统计与成本 | 按公开标准价估算 Token。不作为交付是否成功的判据 |
| AI 定时任务 | 可以周期跑 Agent，也可以在新需求上自动派发 LOOP。`PROJ-123` 由人按下运行，不走定时 |

团队协作一行还写了：管理页面支持中英文，对话工作台目前是中文界面。本书正文用中文，不依赖对话工作台的英文翻译。

## 1.16 一条成功运行的顺序

把九个节点按时间摊开。这张图是后文的目录，不是已经跑通的日志。图中的「人」是林舟或项目里有写权限的成员。审批人若被 `approvers` 收窄，就不是任意成员，规则在第 4 章。

```mermaid
sequenceDiagram
  participant U as 林舟
  participant E as 引擎
  participant R as macOS runner
  participant C as Codex
  U->>E: 对 PROJ-123 运行 ops-mcp-delivery
  E->>R: clarify 领取任务并注入凭据
  R->>C: 本机登录的 Codex
  C-->>E: proposal 素材
  E->>R: design
  R-->>E: design.md specs tasks.md
  E-->>U: spec-gate 等待
  U->>E: 通过
  E->>R: implement 然后 review
  E->>R: test 脚本
  E-->>U: accept 等待
  U->>E: 通过
  E->>R: mr
  E->>R: deliver 脚本回写 Jira
```

*PROJ-123 的主路径。失败和打回不在这张图里*

图里故意没有「合并完成」的回调。`mr` 节点创建合并请求之后，请求是否合入由平台另外轮询托管站点。Jira 上的「验证通过待发版」不是这个轮询的副作用，必须有人（或脚本）带上显式标志再写，第 7 章。

## 1.17 本章核对过的文件，以及没跑过的命令

写作规范要求外部事实带出处。下表是本章句子的来源。命令没有在编写本书的环境里执行：这里没有 Docker，也没有一台 macOS runner。凡是「跑一下就会看到」的句子，都改成了文件里能读到的行为。

本书核对的是 GitHub 上 `Tencent/LoopForge` 的 `main`，提交 `d648d89a97225a319d6bc458a2bf252781ef7201`（2026-12-10，提交说明为修复 CodeBuddy 输入计价）。后文说「源码」都指这一份，除非另注。界面文案、安装脚本的交互提示会随版本变，拿不准的地方标「以源码为准」。

| 文件 | 本章用它证明什么 |
| --- | --- |
| `README.zh-CN.md` | 页首标语、两种工作方式、五类节点、四条内置 LOOP、`./start.sh`、执行器表、Local 计划下线 |
| `docs/deployment.md` | 端口、绑定地址、注册开关、凭据密钥的生成和保留规则 |
| `internal/domain/workflow.go` | 节点类型、`metricStage`、凭据 id、快照字段 |
| `internal/domain/mr.go` | `metricCategory` 的归一 |
| `internal/domain/sop_lane.go` | `sopLane` 的归一 |
| `internal/domain/issue.go` | `baseBranch`、`externalRef`、身份块 |
| `internal/domain/assets.go` | `native` 在 darwin 上变成 `seatbelt` |
| `internal/httpapi/server.go` | `/api/workflows` 的保存、发布、修订、克隆 |
| `internal/engine/run_ops.go` | 重试保留上游产物 |
| `go.mod`、`LICENSE` | 模块名 `agentflow`，MIT，版权 2026 Tencent |

未核对、因此本章不写死的内容：

- 设计器新建节点时除 `flows.js` 以外的每一处默认值。附录会引用 `web/app/flows.js` 里新节点 `maxAttempts: 1` 这一处，因为那里能指到行。
- 体验项目种子数据里的 LOOP id 字符串。界面名称「平台验收 · 脚本与审批」来自 README，内部 id 以数据库种子为准。
- 任何需要登录后才能看到的按钮坐标。界面截图在第 3、4、5、6、9 章，本章不靠坐标描述按钮。

若你手上的提交不是 `d648d89`，先看这三处有没有改名：节点 `type` 的注释、`AGENTFLOW_PROJECT_CREDENTIAL_KEY` 的错误文案、`ResolveSandboxDriver` 对 `darwin` 的返回值。这三处变了，本书的名词表就要跟着改，而不是靠记忆。

仓库里的 [workflow.script.json](https://github.com/ybak/ai-tutorial/blob/main/books/loopforge/demo/workflow.script.json) 是 0.4.5 上跑通的那一版，类型是脚本和审批，不是尚未实跑的 Codex 版。字段若和你本地的校验报错不一致，以报错和结构体为准。

动手前用四个问题收束本章。四个都答得出来，再去装平台。

| 问题 | 合格的答法 |
| --- | --- |
| LoopForge 站在哪一层？ | 编程 Agent CLI 外面。一次交付拆成固定步骤，关键步骤等人，失败可打回或重跑，做法存成 LOOP |
| 这次交付为什么不是一轮 Codex？ | 规格要人点头，评审要换角色，测试要退出码，回写不能让模型关开关 |
| 沙箱驱动写什么？ | `native`。Mac 上运行时解析成 `seatbelt` |
| Jira 编号写进平台的哪个字段？ | 不写进 `source` 或 `externalRef`。只作为自研脚本的参数，编号用占位 `PROJ-123` |

## 本章小结

1. 一句「做完」守不住团队交付。LoopForge 站在编程 Agent 外面，把定型的做法收成 LOOP。`PROJ-123` 走 LOOP，对话留给方案还没定的时候。
2. 节点类型按源码记成 `agent`、`script`、`approval`、`sop`。预览构建在设计器里单独出现，存储上是注入的 Agent 节点。
3. 案例的九个 id 从 `clarify` 到 `deliver`，全书不换。
4. Jira 回写、Codex 的 workspace routing 超时、OpenSpec 文件布局是作者实践和本书适配，不是 LoopForge 的内置对象。
5. 安装入口是 `./start.sh`，默认端口 8090。凭据密钥是 `AGENTFLOW_PROJECT_CREDENTIAL_KEY`。

下一步读第 2 章：在动手改 LOOP 之前，把平台、管理员账号和 Codex 执行器的凭据边界立住。体验项目用来确认人工关口真的会停。

## 验收清单

- [ ] 用自己的话说明 LoopForge 解决什么问题，说出对话和 LOOP 的差别，并为 `PROJ-123` 选定 LOOP。
- [ ] 背出九个节点 id 和类型，指出哪两个是 `approval`、哪两个是 `script`。
- [ ] 指出 `native-mac` 不是源码里的 `driver` 字符串，源码存的是 `native`。
- [ ] 指出 Jira 不在 `PullAll` 的同步来源里，回写技能是案例自研的。
- [ ] 写出安装的三条命令，以及默认监听端口。
- [ ] 说出体验 LOOP 为什么不能代替 `ops-mcp-delivery`。

## 参考速查

理解主线不依赖本节。需要查执行器和安装开关时再来。

执行器凭据，摘自 2026-12-10 的中文 README。表内「本机登录」只出现在 Codex 和 Claude Code 两行。

| 执行器 | 凭据 | 安装方式 |
| --- | --- | --- |
| CodeBuddy | 个人 Key，或管理员配置的平台共享 Key（覆盖对话和 LOOP） | 默认内置，源码构建时可省略 |
| Codex | 个人 Key；已连接的执行机器可使用本机登录 | Docker 镜像内置 |
| Claude Code | 个人 Key；已连接的执行机器可使用本机登录 | 首次使用时从 npm 安装并缓存 |
| OpenCode、Kimi Code、Pi | 仅个人 Key | 首次使用时从 npm 安装并缓存 |
| DeepSeek Harness | 仅个人 Key | Docker 镜像内置 |
| Cursor CLI、Antigravity | 仅个人 Key | 首次在对话中使用时通过厂商安装脚本安装；不会装进 LOOP 沙箱 |
| ZCode | 仅个人 Key | 未内置，需安装到服务或执行机器的 PATH |

README 同时写明：Claude Code 之后的 7 种 Agent CLI 每次运行都在私有 HOME 里生成模型和 MCP 配置，因此始终使用需求责任人在个人设置里填写的 Key 和 Base URL，即使任务跑在已连接的执行机器上。Codex 的本机登录是案例选择的路径，和这 7 种「只用个人 Key」的 CLI 不要混。

常用环境变量，只列本书会再次碰到的。其余以 `docs/deployment.md` 的表为准。

| 变量 | 作用 |
| --- | --- |
| `LOOPFORGE_YES` | 设为 `1` 时接受安装提示 |
| `LOOPFORGE_OFFLINE` | 离线安装。先 `./start.sh load-images` |
| `MIRROR` | `ghcr.io` 或 `ghcr.nju.edu.cn`。不写入 `.env` |
| `LOOPFORGE_BIND` | 默认 `0.0.0.0`。仅本机用 `127.0.0.1` |
| `LOOPFORGE_PUBLIC_URL` | 可选，只改安装脚本打印的地址 |
| `AGENTFLOW_ALLOW_SIGNUP` | 默认允许自助注册。对外要关 |
| `AGENTFLOW_PROJECT_CREDENTIAL_KEY` | Base64 的 32 字节密钥。空则写凭据返回 503 |
| `AGENTFLOW_SECURE_COOKIES` | HTTPS 终结在反向代理上时设为 `true` |
| `AGENTFLOW_SESSION_SECRET` | 多实例之间要稳定 |

## 延伸阅读

- 第 2 章：把 `./start.sh` 跑完。真模型主路径是 Claude Code 的个人配置，Codex 本机登录是可选替代。
- 第 4 章：把上表九个 id 写成 `nodes` 和 `edges`。
- [部署指南](https://github.com/Tencent/LoopForge/blob/main/docs/deployment.md)：账号、runner、凭据密钥的原文。
- [MCP 书](../../mcp/index.html)：运维 MCP 的协议层。本书假定工具已经能用 Python 实现，不重复协议握手。
- [LangChain 书](../../langchain/index.html)：若你要的是进程内的一张图，而不是团队工作台上的一次运行，去那边。LoopForge 的 LOOP 不是 LangGraph 的 `StateGraph`。
