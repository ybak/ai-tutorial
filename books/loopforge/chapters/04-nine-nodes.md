---
chapter: 4
title: 九个节点怎么接
source: internal/domain/workflow.go；internal/domain/preview.go；web/app/flows.js；internal/engine/node_outcome.go（核对提交 d648d89，2026-12-10）
---

# 第 4 章 九个节点怎么接

> 本章导读：角色已经有了。林舟现在要把 `ops-mcp-delivery` 收成九个节点：`clarify`、`design`、`spec-gate`、`implement`、`review`、`test`、`accept`、`mr`、`deliver`。规格门和验收是人工关口，测试和回写是脚本，其余是 Agent。读完本章，你能提交一份和结构体字段对齐的流程草稿，并说清打回、尝试次数和预览构建各自存在哪一层。

```mermaid
flowchart LR
  A["clarify<br/>4.2"] --> B["design"]
  B --> C["spec-gate<br/>approval"]
  C --> D["implement"]
  D --> E["review"]
  E --> F["test<br/>script"]
  F --> G["accept"]
  G --> H["mr → deliver"]
```

*本章操作流程图*

## 你什么时候需要它

| 处境 | 选择 |
| --- | --- |
| 五个角色已经保存，还没有边 | 按 4.2 的顺序连一条直线，打回只加在两个审批节点上 |
| 想把测试拆成另一条可复用流程 | 把 `test` 换成 `type: sop`，并填写 `sopWorkflowId`。案例的主路径不这么做 |
| 交付物是静态网站，评审要在浏览器里看 | 打开预览合同。运维 MCP 不要打开 |
| 节点失败了还想自动再试 | 改 `maxAttempts`。设计器新建节点时这里的初值是 1，见 4.5 |

和第 3 章接上：Agent 节点的 `agentId` 只能填已经存在的角色。审批节点的问题写在 `taskPrompt`，不写在角色的 `prompt` 里。

## 概述

**业务上推荐主路径先做成一条直线，条件分支等规格稳定后再加。** 源码支持边上的 `condition`，类型是 `route` 或 `artifact`，它是声明式的，注释写明它不是表达式语言。`PROJ-123` 不需要按模型输出的路由字段分叉。规格没过就打回 `design`，测试或验收没过就打回 `implement`。打回用审批节点的拒绝，不用条件边。

节点结构体里和案例相关的字段：

| 字段 | 作用 |
| --- | --- |
| `id`、`name`、`type` | `type` 为 `agent`、`script`、`approval`、`sop` |
| `agentId` | Agent 节点引用角色 |
| `taskPrompt` | 只给审批节点，问人要确认什么 |
| `nodePrompt` | 加在角色提示词之后的本步说明。审批节点仍用 `taskPrompt` |
| `approvers` | 收窄谁可以审批。空则项目里有写权限的人都可以 |
| `sopWorkflowId` | `type` 为 `sop` 时引用的流程 |
| `scriptLanguage` | `shell` 或 `python` |
| `script` | 脚本正文 |
| `executionScope` | `run` 或 `repositories`，空视为 `run` |
| `credentialEnv` | 把平台凭据要成环境变量。名字映射，不是值 |
| `artifactOutputs` | 本节点声明的产物 |
| `rejectTo` | 审批拒绝时回到哪个节点 |
| `onFailure` | `fail` 或 `reject` |
| `retryStrategy` | `targeted_fix` 或 `full_redo` |
| `carryOver` | 打回或重试时带上的上下文键 |
| `maxAttempts`、`maxReworks` | 自动尝试和返工上限 |
| `metricStage` | `clarification`、`development`、`testing` 或 `none` |
| `executionRunnerId` | 覆盖角色上的机器绑定 |
| `runOnWorkspaceRebuild` | 仅对脚本有意义：工作区恢复时重放 |

`command` 字段标成旧的命令节点载荷。`ValidateWorkflowRunnerBindings` 仍允许 `agent`、`script`、`command`、`sop` 绑定执行机器，不允许 `approval`。案例不使用 `command` 类型。

## 4.1 边只表达成功之后去哪

`WorkflowEdge` 有 `id`、`source`、`target`、`when`、`condition`。案例里 `when` 用 `success`。条件结构：

| 字段 | 含义 |
| --- | --- |
| `type` | `route` 或 `artifact` |
| `values` | `route` 时接受的取值 |
| `artifact` | 声明过的产物名 |
| `pointer` | JSON Pointer |
| `equals` | 原始 JSON，用来比较指针指到的值 |

引擎如何读取路由文件，测试里出现过脚本把 JSON 写到 `$LOOPFORGE_ROUTE_FILE`。这是测试夹具里的做法，不是要求每条 LOOP 都写路由文件。`PROJ-123` 不加 `condition`。如果你后来让 `clarify` 按「只读」或「含写操作」分叉，再使用 `route`，并在第 6 章的规格里写明取值。不要发明第三种 `type`。

保存流程是 `PUT /api/workflows`。发布是 `POST /api/workflows/:id/publish`。测试表明把一份已经标成 published 的定义直接 PUT 会 400。先存草稿，再发布。非法的 `rejectTo` 也会 400，见 `workflow_reject_target_test.go`。

## 4.2 九个节点各自写什么

| id | type | agentId 或脚本 | 产物 | rejectTo | metricStage |
| --- | --- | --- | --- | --- | --- |
| `clarify` | agent | `clarifier` | `proposal.md` |  | `clarification` |
| `design` | agent | `designer` | `design.md`、`tasks.md` |  | `clarification` |
| `spec-gate` | approval | 无 | 无 | `design` | `clarification` |
| `implement` | agent | `implementer` | 代码在仓库里，另有 `change-notes.md` |  | `development` |
| `review` | agent | `reviewer` | `review-notes.md` |  | `development` |
| `test` | script | pytest | `pytest-log.txt` |  | `testing` |
| `accept` | approval | 无 | 无 | `implement` | `testing` |
| `mr` | agent | `releaser` | 合并请求 URL 写进产物 |  | `development` |
| `deliver` | script | 调用 ship，第 7 章 | `ship-result.txt` |  | `testing` |

`spec-gate` 的 `taskPrompt`：

```text
确认 design.md、specs 和 tasks.md 已经覆盖只读运维能力，并且没有包含未评审的写操作。
通过则进入实现。拒绝则回到 design，并在 context 里写明缺哪一条规格。
```

`accept` 的 `taskPrompt`：

```text
对照 tasks.md 查看变更和 pytest 日志。
通过则允许创建合并请求。拒绝则回到 implement。
```

审批人的结构是 `approvers.userIds` 和 `approvers.roles`。角色取值只有 `owner`、`maintainer`、`member`、`responsible`。`viewer` 在测试里被当成非法。空的 `approvers` 表示不收窄：项目里有写权限的人可以决定。平台管理员始终可以决定。被点名的用户自己仍要有项目写权限。案例把 `spec-gate` 和 `accept` 的 `roles` 设为 `maintainer` 和 `responsible`，避免任意成员在值班时点掉规格门。

拒绝请求的 JSON 是 `RejectRequest`：`nodeId`、`targetId`、`reason`、`context`，外加可选的 `expected`。`expected` 用来把这次点击绑到你正在看的那一次尝试，字段是 `status`、`attempt`、`reworkCount`。通过和重试共用 `HumanDecision`：`nodeId`、`reason`、`context`、`expected`。接口分别是：

| 动作 | 方法与路径 |
| --- | --- |
| 通过 | `POST /api/runs/:id/approve` |
| 拒绝 | `POST /api/runs/:id/reject` |
| 补充后重试 | `POST /api/runs/:id/retry` |
| 放弃重试 | `POST /api/runs/:id/decline-retry` |
| 取消 | `POST /api/runs/:id/cancel` |
| 暂停 | `POST /api/runs/:id/pause` |
| 恢复 | `POST /api/runs/:id/resume` |
| 刷新 SOP | `POST /api/runs/:id/refresh-sop` |
| 放行 | `POST /api/runs/:id/pass` |

这些路由在 `internal/httpapi/runs.go` 的分支里。请求体字段以上表结构体为准。`retry` 会先准备运行的工作区。语义是保留原 run 和已成功上游，第 8 章再用它处理超时。

## 4.3 脚本节点把命令写死

`test` 的脚本用 shell，在仓库范围执行。未在实例上跑过：

```json
{
  "id": "test",
  "name": "测试",
  "type": "script",
  "scriptLanguage": "shell",
  "executionScope": "repositories",
  "script": "python -m pytest -q | tee \"$AGENTFLOW_WORKSPACE/pytest-log.txt\"",
  "artifactOutputs": [
    {"name": "pytest-log", "path": "pytest-log.txt", "mediaType": "text/plain", "required": true}
  ],
  "onFailure": "fail",
  "retryStrategy": "targeted_fix",
  "maxAttempts": 1,
  "maxReworks": 1,
  "metricStage": "testing"
}
```

`python -m pytest` 是否存在，取决于 Mac 上的工具链，因为驱动是 `native`。镜像里有没有 pytest 与这条路径无关。`tee` 的路径使用 `AGENTFLOW_WORKSPACE`。源码在改写仓库范围的门禁命令时会把 `.agentflow/` 换成带这个变量的前缀。脚本是否自动注入该变量，以运行器准备环境的代码为准；若日志里提示找不到该变量，把产物路径改成相对工作区的写法，并在节点上声明 `path`。不要为了让示例「看起来能跑」而编造一个未搜索到的环境变量。此处出现 `AGENTFLOW_WORKSPACE`，是因为 `verification.go` 的改写函数真实使用了这个名字。

`deliver` 的脚本在第 7 章给完整形状。本章只定类型：它是 `script`，不是 `agent`。这样模型没有机会在命令前加环境变量。

`runOnWorkspaceRebuild` 为真时，恢复已经用过的环境会重放这条脚本。校验要求这种节点的类型是 `script` 或 `command`。pytest 可以重放。会给 Jira 写评论的 `deliver` 不要重放，除非脚本自己做了幂等。案例把 `deliver` 的这个字段留空（false）。

## 4.4 设计器里的初值和引擎里的下限

`web/app/flows.js` 在新建节点时写入 `maxAttempts: 1`、`maxReworks: 3`、`onFailure: 'fail'`、`retryStrategy: 'targeted_fix'`，`carryOver` 初值是 `failed_checks`、`last_error`、`upstream_artifacts`。预览构建注入的节点另写 `maxAttempts: 2`。界面上「单轮最多试几次」的输入框最小 1、最大 9，空值回落成 1。

引擎侧 `shouldRetryFailedAttempt` 使用 `attempt < max(1, node.MaxAttempts)`。因此存成 0 也会按 1 次来比较。不要靠把字段删成 0 来表达「无限重试」。没有无限。

作者那次 review 失败，节点上的 `maxAttempts` 是 2。两次都耗在 Codex 启动，运行被判失败。把设计器初值 1 和这次配置 2 分开记。第 8 章建议在网络不稳时加大这个数，同时先探测连通，而不是只把数字改大。

`retryStrategy` 两个值的界面文案是「只修失败项」和「整步重做」。案例的 Agent 节点用 `targeted_fix`。脚本失败通常要整段重跑，`test` 仍填 `targeted_fix` 也没有更细的脚本内修复，失败就进 `onFailure`。`onFailure: reject` 会试图按打回处理。审批节点才设了 `rejectTo`。普通节点不要设 `reject`，除非你读过当前引擎对非审批节点的拒绝路径。以源码为准，案例不设。

`maxReworks` 限制打回再进来的轮数。`spec-gate` 打回 `design` 会消耗它。案例给 `design` 和 `implement` 各 3，与设计器初值相同。评测建议里的 `update_node` 只允许改 `maxAttempts`、`maxReworks`、`onFailure`、`retryStrategy`，见 `internal/runeval`。那是运行评测的窄接口，不是日常编辑。日常编辑仍走流程设计器或 `PUT /api/workflows`。

## 4.5 子 LOOP 和预览构建不要塞进这条主路径

子 LOOP 节点：

```json
{
  "id": "extra-tests",
  "name": "复用回归",
  "type": "sop",
  "sopWorkflowId": "<另一条已发布流程的 id>",
  "maxAttempts": 1
}
```

案例没有 `extra-tests`。需要时再加，并接受父运行要等子运行。子运行恢复后，父节点若因这个孩子失败，引擎会在父流程上重试该节点并接上同一个孩子，而不是另起一个。注释在 `resumeParentAfterChildRecoveryContext`。这是行为说明，不是要求你现在制造一个子流程。

预览是流程上的 `preview` 合同，不是第五种存储类型。`PreviewContract.enabled` 为真且 `kind` 为空或 `static` 时，引擎注入节点，id 固定为 `af-preview-build`。默认源码目录 `dist`，默认入口 `index.html`，保留时间上限常量是 30 天的秒数。注入节点的类型在 `flows.js` 里写成 `agent`。运维 MCP 没有 `dist/index.html`。`preview` 留空或 `enabled: false`。

打开预览还会引入浏览器镜像和归档任务。第 2 章的离线安装才需要关心 `AGENTFLOW_BROWSER_IMAGE`。主路径保持关闭，避免为了一个看不了的静态站点去拉浏览器镜像。

## 4.6 流程头上要写的字段

除了节点和边，草稿的头部：

| 字段 | 案例 |
| --- | --- |
| `id` | `ops-mcp-delivery` |
| `name` | 运维 MCP 交付 |
| `projectId` | 平台生成的项目 id |
| `status` | 保存时让服务决定。不要自行把第一份 PUT 标成 `published` |
| `sandboxProfileId` | `ops-native` |
| `metricCategory` | `requirement` |
| `sopLane` | `backend` |
| `projectCredentialIds` | 第 5 章创建凭据之后填 id，最多 16 个 |
| `generic` | false。true 的话不能绑执行机器，也不能在运行时解析项目凭据 |
| `description` | 一句话：只读运维 MCP，规格门通过后才改代码 |

`autoSelectSandbox` 为真时，每次新运行在目标项目里解析沙箱。案例关闭它，固定 `ops-native`，避免某次运行突然落到 `generic-docker`，Codex 的本机登录就不见了。

`browserVerification` 会让 LOOP 的 Agent 准备内置浏览器。案例关闭。

脚本版全文在 [workflow.script.json](https://github.com/ybak/ai-tutorial/blob/main/books/loopforge/demo/workflow.script.json)。它已经对 0.4.5 调用过 `PUT /api/workflows` 并发布。

## 4.7 发布之前的自检

| 检查 | 不过就会怎样 |
| --- | --- |
| 每个 Agent 节点的 `agentId` 都能在项目里找到 | 运行期失败。保存期是否拦截以当前校验为准 |
| `spec-gate.rejectTo` 等于 `design`，`accept.rejectTo` 等于 `implement` | 指到不存在的 id 时保存或发布返回 400 |
| `approval` 没有 `executionRunnerId` | 绑定机器会报「步骤不能绑定执行机器」 |
| `metricStage` 只取允许的五个值，含空串 | 其他字符串直接错误 |
| 脚本的 `runOnWorkspaceRebuild` 没有开在 Agent 上 | `Validate` 工作区准备逻辑会拒绝 |
| 凭据 id 属于本项目且未停用 | 运行时领取失败，第 5 章 |
| `generic` 不是 true | 项目凭据解析会要求先复制到当前项目 |

发布之后再跑。第一次运行用一个不会写 Jira 的干跑开关，第 7 章。即使脚本节点写死了命令，也要确认命令内部默认是干跑，而不是默认真写。

## 4.8 脚本版在 0.4.5 上的那一次

2026-12-10 导入的就是这一章的九个 id，但类型和「理想的 Codex 图」不同：澄清、方案、实现、评审、测试、合并请求、交付都是 `script`，只有规格确认和人工验收是 `approval`。原因写在 demo README：接口拒绝 `executorId=mock`。运行 `run-1796903229187441034` 最终 `succeeded`。`mr` 节点的标准输出里有本地提交 `4fd80a8`，信息是 `ops-check health`。没有推送。

发布后的流程头是：`sandboxProfileId` 为 `generic-docker`，`metricCategory` 为 `requirement`，`sopLane` 为 `backend`，`status` 为 `published`。执行上下文的 `executionMode` 是 `cloud`，工作区主机是 `loopforge-platform`。自托管 runner 没有领到这次任务。

真模型主路径把前四个思考步骤改回 `agent`，文件是 [workflow.claude-code.json](https://github.com/ybak/ai-tutorial/blob/main/books/loopforge/demo/workflow.claude-code.json)。角色的 `executorId` 是 `claude`。可选的 Codex 文件是 [workflow.codex.json](https://github.com/ybak/ai-tutorial/blob/main/books/loopforge/demo/workflow.codex.json)。两份的 `sandboxProfileId` 都写成 `REPLACE_WITH_NATIVE_SANDBOX`，导入脚本在没有 `LOOPFORGE_SANDBOX` 时会停下来。这是故意的，避免把需要本机 CLI 的步骤发进平台容器。

## 本章小结

1. 九个节点是一条直线。两个审批节点用 `rejectTo` 打回，不用条件边。
2. `test` 和 `deliver` 是脚本。`deliver` 不在工作区重建时重放。
3. 设计器初值 `maxAttempts` 为 1。引擎把 0 也当成至少 1。作者的 review 节点配的是 2。
4. 子 LOOP 的类型字符串是 `sop`。预览构建是注入的 Agent 节点，id 为 `af-preview-build`。
5. 草稿放在 demo JSON 里，未对真实接口调用。

下一步第 5 章：给这条流程绑上 `ops-mcp-runtime`，并配置那把 32 字节的密钥。

## 验收清单

- [ ] 画出九个 id 的顺序，标出两个 `approval` 和两个 `script`。
- [ ] 写出 `spec-gate` 的 `rejectTo` 和 `accept` 的 `rejectTo`。
- [ ] 说出新建节点时 `flows.js` 写入的 `maxAttempts` 是 1，而引擎用 `max(1, MaxAttempts)`。
- [ ] 说明预览合同打开后出现的节点 id 是什么，以及本案例为什么关闭。
- [ ] 指出 `approval` 节点不能绑 `executionRunnerId`。
- [ ] 打开 demo JSON，核对 `when` 是否都是 `success`。

## 参考速查

理解主线不依赖本节。条件边和运行控制的路径在你要分叉或做接口集成时再查。

`WorkflowCondition.type` 只有 `route` 和 `artifact`。`equals` 的类型是原始 JSON，比较的是指针指向的值，不是一段脚本。

运行控制路径再列一次，方便从运行页对接口：

| 路径 | 作用 |
| --- | --- |
| `/api/runs/:id/approve` | 通过审批 |
| `/api/runs/:id/reject` | 拒绝，体里有 `targetId` |
| `/api/runs/:id/retry` | 从节点重试，保留上游 |
| `/api/runs/:id/pass` | 放行 |
| `/api/runs/:id/pause` | 暂停 |
| `/api/runs/:id/resume` | 恢复 |
| `/api/runs/:id/cancel` | 取消 |
| `/api/runs/:id/refresh-sop` | 刷新运行上的 SOP |

`carryOver` 的设计器初值是三个字符串：`failed_checks`、`last_error`、`upstream_artifacts`。它们是上下文的键名，不是文件路径。引擎是否逐字读取这三个键，以调度代码为准。案例保留设计器写上的初值，不另造键。

## 延伸阅读

- 第 5 章：`projectCredentialIds` 和 `credentialEnv` 的差别。前者是流程级 id，后者是脚本要的变量名映射。
- 第 6 章：`clarify` 和 `design` 的产物如何对应 OpenSpec 的四份文件。
- 第 8 章：`POST /api/runs/:id/retry` 在超时之后怎么用。
- `web/app/flows.js`：新建节点的初值。界面改了以文件为准。
- [LangChain 书第 5 章](../../langchain/chapters/05-conditional-and-cycles.html)：那边的条件边是 Python 函数。这边的 `condition` 是声明式 JSON，不要互相抄语法。
