---
chapter: 3
title: 角色上挂技能、MCP 和门禁
source: internal/domain/agent.go；internal/domain/assets.go；internal/domain/verification.go（核对提交 d648d89，2026-12-10）
---

# 第 3 章 角色上挂技能、MCP 和门禁

> 本章导读：`PROJ-123` 的实现和评审不能是同一个角色。林舟要在项目里准备 `clarifier`、`designer`、`implementer`、`reviewer`、`releaser`。每个角色自己带提示词、Codex、技能、MCP 和校验门禁。人工关口和脚本节点不使用这些角色。读完本章，你能把一个 `AgentDefinition` 写到字段级，并说出 `platformMcp` 为什么不是 `mcpServers` 里的一个普通 id。

```mermaid
flowchart LR
  A["五个角色<br/>3.2"] --> B["prompt 与 rules<br/>3.3"]
  B --> C["skills<br/>3.4"]
  C --> D["mcpServers<br/>3.5"]
  D --> E["platformMcp<br/>3.6"]
  E --> F["verification<br/>3.7"]
  F --> G["节点只引用 agentId<br/>第 4 章"]
```

*本章操作流程图*

## 你什么时候需要它

| 处境 | 选择 |
| --- | --- |
| 节点还没画，人已经知道谁写方案、谁写代码、谁评审 | 先写角色。节点只保存 `agentId` |
| 想让同一个人设既出现在 LOOP 里，又被 Main Bot 叫来当子 Agent | 就用这一份角色。README 说两种调用共用 |
| 只是要停下来等人看文档 | 不要建角色。那是 `approval` 节点的 `taskPrompt` |
| 只是要跑 pytest | 不要建角色。那是 `script` 节点 |

和第 2 章接上：执行器已经选定 Codex，机器也接上了。角色上的 `executionRunnerId` 可以指向那台 Mac；节点和需求还可以再覆盖。空着则等到角色在绑定的机器上启动时再选，快照里的 `executorDefaults` 就是这个推迟。

## 概述

**业务上推荐一个角色只做一件事，评审角色不挂实现用的写仓库技能。** 源码并不禁止你把全部技能塞进同一个角色。禁止来自本书的立场，理由是 README 已经把「自己评审自己的代码」写成团队交付不能接受的失败。

角色的结构体是 `AgentDefinition`。下面这张表按 json 名字列出本书会写进案例的字段。没列出的字段不是不存在，是 `PROJ-123` 用不到，例如 `hooks` 在 3.9 单独说明为什么先留空。

| 字段 | 类型 | 案例里怎么用 |
| --- | --- | --- |
| `id` | 字符串 | `clarifier` 等五个固定 id |
| `name` | 字符串 | 给人看的中文名 |
| `projectId` | 字符串 | 星帆这个项目的 id。平台生成，不把项目起名为真实部门 |
| `description` | 字符串 | 一句话 |
| `prompt` | 字符串 | 身份、任务、顺序和限制。引擎会再包一层 |
| `rules` | 字符串数组 | 引用规则 id，不是把整篇规范贴进来 |
| `skills` | 字符串数组 | 技能 id。`loopforge-jira` 只挂在需要读卡的角色上 |
| `mcpServers` | 字符串数组 | MCP 定义的 id |
| `platformMcp` | 布尔 | 独立开关。打开后绑定保留 id `agentflow-platform` |
| `knowledgeBase` | 布尔 | 案例关闭。打开会再绑只读的知识 MCP |
| `executionRunnerId` | 字符串 | Mac 那台 runner 的 id |
| `executorId` | 字符串 | Codex 对应的执行器 id |
| `model` | 字符串 | 以 Codex 在这台机器上实际可用的模型名为准，不编造 |
| `effort` | 字符串 | Codex 允许 `low`、`medium`、`high`、`xhigh`、`max`、`ultra`。空表示 CLI 默认 |
| `loop` | 对象 | 一次调用内部的自校正，和节点的 `maxAttempts` 不是一回事 |
| `verification` | 数组 | 命令、人工或 MR 门禁 |
| `artifactOutputs` | 数组 | 角色声明的产物。节点上还可以再声明 |

`prompt` 的注释写得很具体：它是角色唯一的自由文本，包含身份、任务、顺序和限制。引擎用角色名，加上从产物合同、校验门禁和节点重试策略推导出来的段落，把它包起来。模拟执行器还会读其中的 `[[mock:...]]` 指令。案例不用 mock。不要在 `prompt` 里再写一套「你有三次机会」，次数在 `loop` 和节点的 `maxAttempts` 里。

## 3.1 五个角色的分工

| id | 名称 | 挂上的能力 | 不挂的能力 |
| --- | --- | --- | --- |
| `clarifier` | 澄清 | `loopforge-jira` 的 brief；`platformMcp` 读平台工作项 | 写仓库的门禁、创建合并请求 |
| `designer` | 方案 | 把澄清收成 `design.md`、`specs/`、`tasks.md` | Jira 写回。写回是 `deliver` 的脚本 |
| `implementer` | 实现 | 仓库、项目凭据能注入到的运行环境、实现所需的 MCP | 自己宣布评审通过 |
| `reviewer` | 评审 | 读 diff 的技能、只读的检查命令 | `loopforge-jira` 的 ship。评审节点不该改卡状态 |
| `releaser` | 合并请求 | 托管平台允许的 MR 能力。工具名以所配 MCP 为准 | 把 Jira 标成待发版。那要等显式的 merged 标志 |

人工关口 `spec-gate` 和 `accept` 不出现在这张表里。脚本节点 `test` 和 `deliver` 也不出现。若设计器强迫你选角色，那是界面约束，以界面为准；存储上 `agentId` 对非 agent 节点是可空的，注释把它标成 `omitempty`。

![五个角色](../assets/images/practice/ch03-roles-list.png)

*角色定义：项目里的五个角色。*

## 3.2 把提示词写成身份，而不是写成流程

流程顺序已经在边上。角色提示词若再写「做完去找评审」，模型会在引擎还没调度时自己跳步。`clarifier` 的提示词只约束这一次调用的产出。下面是本书拟定的正文，未写入运行中的平台。

![角色编辑的身份页](../assets/images/practice/ch03-role-identity.png)

*角色编辑 · 身份：显示名称、标识、运行方式、CLI、模型。*

![角色编辑的任务页](../assets/images/practice/ch03-role-task.png)

*角色编辑 · 任务：角色任务提示词。*

```text
你是星帆出海的澄清角色 clarifier。
输入是平台工作项里的标题和描述。工作项编号以身份块为准，不要从分支名猜测。
外部跟踪编号 PROJ-123 只存在于 Jira，不要把它写成工蜂或 TAPD 的 id。
请列出：要交付的只读运维能力、明确不做的写操作、验收时必须看到的命令输出。
不要修改仓库，不要创建合并请求，不要调用任何会写入 Jira 的脚本。
```

`designer` 在此基础上要求把结论写成三个路径，和第 6 章的 OpenSpec 适配对齐：

```text
你是方案角色 designer。
根据上游产物写出 design.md、specs 目录下的说明，以及 tasks.md。
每一条任务都要能被 implementer 独立完成，并被 test 节点的 pytest 覆盖到。
不要开始改业务代码。
```

`implementer` 和 `reviewer` 的差别要写进提示词，也要写进技能列表。只写提示词不够，因为技能一旦挂上，模型就真的能调用。`reviewer` 的提示词：

```text
你是评审角色 reviewer。你没有参与实现。
只根据 diff 和上游的 design.md 列出必须改的问题。
不要把评审结论写成 Jira 状态。
不要为了让检查通过而放宽校验命令。
```

`rules` 用来挂项目级的短规范，例如「日志不打印令牌」。规则结构体 `RuleDefinition` 有 `content`、`priority`，以及 `global`。`global` 为真时，列在 `workflowIds` 里的流程的每个节点都会额外收到这条规则。案例把「不打印 `OPS_MCP_TOKEN`」做成全局规则，绑到 `ops-mcp-delivery`。不要把令牌样例写进规则正文。

## 3.3 技能是一份文件快照，不是一句提示词

`SkillDefinition` 的字段：

| 字段 | 含义 |
| --- | --- |
| `id`、`name`、`description` | 目录信息。角色的 `skills` 数组存 id |
| `projectId`、`shared` | 项目内或共享 |
| `content` | 旧的目录输入和内嵌模板 |
| `files` | 路径到文本的映射 |
| `fileRefs` | 二进制文件的清单。内容在 `skill_files` 表，下发运行时才加载 |
| `source` | 非空表示来自市场的只读快照，只有市场更新流程能替换文件 |

`SkillFileRef` 有 `path`、`size`、`sha256`、`mode`。`mode` 保留可执行位，这样脚本在沙箱里仍是可执行文件。路径必须通过相对路径校验，不能用 `..` 逃出技能目录。

`SkillSource` 目前的提供者常量是 `skillhub`（`SkillSourceSkillHub`）。字段有 `provider`、`namespace`、`slug`、`version`、`homepage`、`installedAt`、`updatedAt`。注释说明 SkillHub 的 slug 只在发布者命名空间内唯一，所以两个都留着。

`loopforge-jira` 不是 SkillHub 上的包，案例里它没有 `source`。文件由项目自己上传。第 7 章写这三个脚本的行为：`brief`、`dor`、`ship`。本章只决定谁能看见这个技能 id。

| 角色 | `skills` 里是否包含 `loopforge-jira` |
| --- | --- |
| `clarifier` | 包含。只用 brief，提示词里禁止 ship |
| `designer` | 不包含。方案不改外部跟踪器 |
| `implementer` | 不包含。实现阶段的状态推进若要发生，也由脚本节点做，不由模型调用 |
| `reviewer` | 不包含 |
| `releaser` | 不包含。合并请求不是 Jira 状态 |

这是立场。源码允许任意角色挂任意技能。作者的运行里，Agent 曾经自己在命令前加上 `JIRA_WRITEBACK_DRY_RUN=0`。把技能从实现者身上拿掉，是为了减少这条路径，不是平台的强制。

Main Bot 的技能上限是另一个常量：`AssistantPreferencesSkillsMax` 等于 20。角色上的 `skills` 数组有没有同样的上限，以保存角色时的校验为准，本章不把 20 套到角色上。

## 3.4 MCP 定义和角色上的引用是两层

![角色的技能与工具](../assets/images/practice/ch03-role-skills-tools.png)

*角色编辑 · 技能与工具：必须遵守、怎么干活、外部工具 MCP。*

角色只存 MCP 的 id。定义在 `MCPServerDefinition`：

| 字段 | 含义 | 案例 |
| --- | --- | --- |
| `transport` | `stdio` 或 `http` | 运维 MCP 若被别的节点调用，用它真实的传输。本书不假装已经知道 |
| `command`、`args` | stdio 的启动命令 | 以仓库里的入口为准 |
| `url` | http 的地址 | 使用 `https://mcp.example.com/ops` 这种占位 |
| `headers`、`environment` | 不要把长期令牌写进仓库里的定义 | 能用凭据引用就用 `authType` |
| `authType` | 空、`github-token` 或 `credential` | 项目令牌用 `credential` |
| `credentialKind` | `authType` 为 `credential` 时，作为 Authorization Bearer 的平台凭据种类 | 值不进资产本身 |
| `scope` | `project`、`personal`，空是旧的共享资产 | 案例用 `project` |
| `timeoutSec` | 超时秒数 | 以定义时填的整数为准，不设一个「官方默认」 |

`PublicMCPServers` 会在返回给浏览器时做脱敏。具体抹掉哪些键以 `mcp_masking.go` 为准。不要假设前端能看见 `headers` 里的密钥。

工蜂和 TAPD 的绑定在 `internal/tracker/catalog.go`。它按市场 id 或名字里的 `gongfeng`、`tapd` 找 HTTP MCP，并要求有 `Authorization` 头。找不到就报「未配置 MCP 地址」或「未配置认证」。案例的 Jira 不走这个查找。不要把 Jira 的 MCP 命名成 `tapd`，否则会被 tracker 客户端当成 TAPD。

## 3.5 platformMcp 是保留开关

常量 `PlatformMCPServerID` 的值是 `agentflow-platform`。注释写明：它是引擎在运行时合成的绑定，指向平台自己的 Streamable HTTP `/mcp`，不是 `mcp_servers` 表里的一行。所以角色用布尔字段 `platformMcp`，而不是把这个字符串塞进 `mcpServers`。

打开之后，该角色的每次运行都会收到平台的公开操作，注释里的例子是 issues、tasks、runs、projects。`clarifier` 打开它，用来读当前工作项，而不是让模型凭标题去搜索。`reviewer` 也打开，用来读本次 run 的产物列表。`implementer` 可以关闭，避免它用平台 API 去改需求状态。又是立场：源码没有「实现者禁止 platformMcp」的校验。

`knowledgeBase` 为真时，再绑一个只读的 `agentflow-knowledge`，并附上内置的使用规则。上游知识库的凭据留在平台，角色只拿到短期的、项目范围的令牌。`PROJ-123` 的规格在仓库文件里，不在知识库里，所以五个角色都设为 false。

执行容器要能访问平台 MCP。部署指南要求设置 `AGENTFLOW_PLATFORM_MCP_URL` 为执行侧真正能解析的地址。Mac 上的 runner 访问 `https://loopforge.example.com`，不要填容器内网才存在的主机名，除非那台 Mac 真的能解析它。

## 3.6 校验门禁在角色上，尝试次数在节点上

![角色的产物与门禁](../assets/images/practice/ch03-role-artifacts-gates.png)

*角色编辑 · 产物与门禁：最多试几次、试完仍失败、要交的文件、产物过后的门禁命令。*

`VerificationGate`：

| 字段 | 取值 |
| --- | --- |
| `mode` | `command`、`manual`、`mr`。空但带了命令时，`gateMode` 会当成 `command` |
| `stage` | `after_execution` 或 `before_publish` |
| `commands` | 命令字符串数组。`mr` 模式不允许带命令 |
| `required` | 布尔 |
| `onFailure` | 注释列出 `loop`、`reject`、`fail`、`human` |
| `executionScope` | 命令门禁必填：`run` 或 `repositories` |

`ValidateVerificationGate` 拒绝未知的 mode 和 scope。命令门禁若没写 scope，错误会带上门禁 id，并要求 `run` 或 `repositories`。`CommandNeedsRepository` 用一种保守的字符串判断：去掉前缀 `set -e` 之后，命令里若包含 `git `、`git` 加制表符、`.git/` 或 `$(git`，就认为它要在仓库范围跑。这个判断不是完整的 shell 解析器。你写了一条用变量拼出来的 git 命令，它可能看不出来。需要碰仓库时显式写 `repositories`。

`reviewer` 上的一条门禁，未实测：

```json
{
  "id": "diff-exists",
  "name": "工作区存在变更说明",
  "mode": "command",
  "stage": "after_execution",
  "commands": ["test -s design-notes.md"],
  "required": true,
  "onFailure": "fail",
  "executionScope": "run"
}
```

`test -s` 不碰 git，scope 用 `run`。若改成 `git diff --exit-code`，scope 改为 `repositories`。`mr` 模式的门禁由引擎检查：每个推送了新提交的仓库，托管平台上都要有从工作分支指向本次目标分支、且包含已推送 tip 的合并请求。门禁自己没有命令。`releaser` 可以挂这种门禁。工蜂或 GitHub 的具体查询以 tracker 代码为准，不要在门禁命令里再写一套 curl。

节点的 `maxAttempts` 限制的是引擎把整个节点重跑几次。角色的 `loop` 限制的是同一次调用、同一个沙箱里的自校正：

| 字段 | 取值 |
| --- | --- |
| `enabled` | 案例里 `reviewer` 打开，让它在门禁失败时先在本次调用内改 |
| `maxIterations` | 整数。案例用 2。没有在源码里找到「默认 2」的常量，这个 2 是本书定的 |
| `exitCondition` | `all_gates_pass` 或 `executor_success` |
| `onExhausted` | `fail` 或 `human` |
| `feedbackPrompt` | 可选。告诉模型上一轮门禁的输出在哪 |

`reviewer` 用 `all_gates_pass` 和 `onExhausted: fail`。失败之后才轮到节点的 `maxAttempts`。第 8 章那次超时发生在 Codex 进程本身，还没进入门禁循环。两种计数都会被消耗的前提是进程真的跑起来了。以 `shouldRetryFailedAttempt` 的排除列表为准：工作区控制配置错误、产物写入失败、达到最大轮数、校验失败、工作目录挂载失败，不会再自动重试。

`HumanInterventionPoint` 的 `stage` 有四档。注释说当前引擎强制的是 `after_execution` 和 `before_publish`；`before_execution` 和 `on_failure` 明确留给远端 worker。案例不在角色上再挂人工点，避免和 `spec-gate`、`accept` 两个审批节点重复。一个人看两次的话，要在提示里写清两次看的东西不同。

## 3.7 思考强度只填 CLI 认识的词

`ValidateAgentEffort`：空字符串通过。执行器种类不在表里则报「当前 CLI 不支持设置思考强度」。词不在列表里则报「思考强度取值不被当前 CLI 支持」。

Codex 的列表是 `low`、`medium`、`high`、`xhigh`、`max`、`ultra`。不要把 Claude 的 `ultracode` 填到 Codex 角色上。各 CLI 的表在 `ExecutorEffortLevels`。案例五个角色都把 `effort` 留空，用 CLI 默认，减少一个会因升级改名的字段。

`ExecutorDefinition` 的 `kind` 注释列举了 `mock`、`claude-code`、`codex`、`codebuddy`。界面上还有更多 CLI。角色通过 `executorId` 指向执行器，不在角色上重复写二进制路径。

## 3.8 钩子先留空

`AgentHook` 的 `event` 注释是 `SessionStart`、`UserPromptSubmit`、`PreToolUse`、`PostToolUse`、`Stop`。`language` 是 `shell` 或 `python`。运行时把公共子集编译成 Claude Code、Codex 或 CodeBuddy 的原生钩子配置，而且只对这个角色的调用生效。

案例不配钩子。理由：作者已经观察到模型会在命令前加环境变量。再加一个 `PreToolUse` 钩子去拦截，属于第二层防御，值得做，但钩子脚本的判定条件要以你测试过的 Codex 钩子协议为准。本章标成未做。若你加上钩子，`executionScope` 空着表示旧行为，在 run 工作区根跑一次；要每个仓库跑一次就写成 `repositories`。

## 3.9 一份角色 JSON 的形状

`reviewer` 的草稿，未对接口调用过。`projectId`、`executorId`、`executionRunnerId` 用尖括号表示必须换成平台生成的 id。

```json
{
  "id": "reviewer",
  "name": "评审",
  "projectId": "<项目 id>",
  "description": "只读评审 ops-mcp 的 diff",
  "prompt": "你是评审角色 reviewer。你没有参与实现。只根据 diff 和上游的 design.md 列出必须改的问题。不要改 Jira。",
  "rules": ["no-token-in-logs"],
  "skills": [],
  "mcpServers": [],
  "platformMcp": true,
  "knowledgeBase": false,
  "executionRunnerId": "<runner id>",
  "executorId": "<codex executor id>",
  "effort": "",
  "loop": {
    "enabled": true,
    "maxIterations": 2,
    "exitCondition": "all_gates_pass",
    "onExhausted": "fail"
  },
  "verification": [
    {
      "id": "diff-exists",
      "name": "存在评审笔记",
      "mode": "command",
      "stage": "after_execution",
      "commands": ["test -s review-notes.md"],
      "required": true,
      "onFailure": "fail",
      "executionScope": "run"
    }
  ],
  "artifactOutputs": [
    {"name": "review-notes", "path": "review-notes.md", "mediaType": "text/markdown", "required": true}
  ]
}
```

产物合同 `ArtifactContract` 的路径相对节点工作区，注释说 Markdown 是默认的交换格式。`mediaType` 可以省略。

保存角色的 HTTP 路径以 `server.go` 里 agents 那段为准，本章不复述未再读一遍的方法名。若返回 400，先看 `effort`、门禁的 `mode` 和 `executionScope`，这三处有明确的校验函数。

## 本章小结

1. 五个角色 id 固定。审批和脚本不借用它们。
2. `skills` 和 `mcpServers` 存的是 id。`platformMcp` 是布尔，对应保留服务器 `agentflow-platform`。
3. `loopforge-jira` 只挂在 `clarifier`，并且提示词禁止它调用 ship。真正的回写在脚本节点。
4. 门禁的命令模式必须写 `run` 或 `repositories`。`mr` 模式不带命令。
5. 角色内部的 `maxIterations` 和节点的 `maxAttempts` 是两层。

下一步第 4 章把这些 `agentId` 放进九个节点，并连上边。

## 验收清单

- [ ] 写出五个角色 id，并指出 `reviewer` 的 `skills` 为空。
- [ ] 说明 `platformMcp: true` 不会在 `mcp_servers` 表里插入 `agentflow-platform`。
- [ ] 给一条 `git diff` 门禁选择 `repositories`，给一条 `test -s` 门禁选择 `run`。
- [ ] 说出 Codex 的 `effort` 不能填 `ultracode`。
- [ ] 指出 `loop.maxIterations` 耗尽和节点 `maxAttempts` 耗尽不是同一次计数。
- [ ] 说明为什么 `implementer` 不挂 `loopforge-jira`。这是立场，要能复述作者遇到的环境变量绕过。

## 参考速查

理解主线不依赖本节。钩子事件和干预阶段只在你要加第二层拦截时查阅。

| 钩子 `event` | 注释中的名字 |
| --- | --- |
| 会话开始 | `SessionStart` |
| 用户提示提交 | `UserPromptSubmit` |
| 工具前 | `PreToolUse` |
| 工具后 | `PostToolUse` |
| 停止 | `Stop` |

| 干预 `stage` | 当前引擎 |
| --- | --- |
| `before_execution` | 注释写明留给远端 worker |
| `after_execution` | 当前引擎会执行 |
| `before_publish` | 当前引擎会执行 |
| `on_failure` | 注释写明留给远端 worker |

思考强度表摘自 `ExecutorEffortLevels`。空字符串表示用 CLI 默认，不在表内。

| `kind` | 允许的 `effort` |
| --- | --- |
| `claude-code`、`codebuddy` | `low` `medium` `high` `xhigh` `max` `ultracode` |
| `codex` | `low` `medium` `high` `xhigh` `max` `ultra` |
| `opencode` | `low` `medium` `high` |
| `cursor` | `none` `minimal` `low` `medium` `high` `xhigh` `max` `ultra` |
| `agy` | `low` `medium` `high` `xhigh` `max` |
| `kimi` | `none` `thinking` `low` `high` `max` |
| `pi` | `minimal` `low` `medium` `high` `xhigh` `max` |
| `dsh` | `none` `low` `high` `max` |
| `zcode` | `low` `high` `max` |

`IsAgentCLIKind` 为真的种类是 `opencode`、`cursor`、`agy`、`kimi`、`pi`、`dsh`、`zcode`。它们的模型和 MCP 配置在私有 HOME，只用责任人的个人凭据。Codex 不在这个列表里。

## 延伸阅读

- 第 4 章：节点引用 `agentId`，审批节点改用 `taskPrompt`。
- 第 5 章：`credentialKind` 指向的项目凭据如何在领取时变成环境变量。
- 第 7 章：`loopforge-jira` 的三个脚本和干跑开关。
- [MCP 书](../../mcp/index.html)：`transport` 为 `stdio` 或 `http` 时协议层怎么握手。本书只写 LoopForge 的定义字段。
- `internal/domain/agent.go`：思考强度和平台 MCP 的注释。升级后若常量改名，以文件为准。
