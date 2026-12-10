---
chapter: 5
title: 凭据、重试、跟踪器与对话里的图
source: internal/repo/project_credentials.go；internal/httpapi/runners.go；internal/tracker/service.go；web/app.js；chatbot/src/code-block.js（核对提交 d648d89，2026-12-10）
---

# 第 5 章 凭据、重试、跟踪器与对话里的图

> 本章导读：`SAIL-1` 已经用脚本跑完，没有碰项目凭据。林舟下一件要做的事是把 `OPS_MCP_TOKEN` 放进项目，而不是放进仓库。与此同时要记住：合并是否完成靠轮询，主界面的 Markdown 不会画出 mermaid，对话子应用才会。读完本章，你能配置那把 32 字节的密钥，说出领取任务时才注入的原因，并分清工蜂、TAPD、GitHub 和自研 Jira 技能各管哪一层。

```mermaid
flowchart LR
  A["配 32 字节密钥<br/>5.1"] --> B["字段省略则留原值<br/>5.2"]
  B --> C["领取时注入<br/>5.3"]
  C --> D["从当前节点重试<br/>5.4"]
  D --> E["跟踪器与轮询<br/>5.5"]
  E --> F["图只在对话里<br/>5.6"]
```

*本章操作流程图*

## 你什么时候需要它

| 处境 | 选择 |
| --- | --- |
| 脚本要一个令牌，人不想把它写进 LOOP 的 `script` 字段 | 建项目凭据，流程只存 id |
| 写凭据接口返回 503 | 先配 `AGENTFLOW_PROJECT_CREDENTIAL_KEY`，不要换一个字段名再试 |
| 节点失败，上游产物还在 | `POST /api/runs/:id/retry`，不要新开一条运行 |
| 想在 Jira 里看状态 | 不要找平台的 Jira 同步。那是第 8 章的自研技能 |
| 审批页里的设计文档有 mermaid，图是一堆源码 | 这是 0.4.5 主界面的行为。对话子应用另有渲染 |

和第 4 章接上：流程头上的 `projectCredentialIds` 只是 id 列表。值不进 `workflowSnapshot`。

## 概述

**业务上推荐把会轮换的令牌放进项目凭据，把代理放进 runner 进程环境。** 凭据变量名不能占用 `HTTPS_PROXY` 这一类保留名。代理不是项目秘密，它是这台机器怎么出门。两件事分开，第 8 章的超时才查得动。

2026-12-10 的脚本版运行没有创建凭据。下面的接口行为来自同一天的源码，不是那次运行的响应日志。

## 5.1 没有密钥就是 503

`projectCredentialCipher` 读取 `AGENTFLOW_PROJECT_CREDENTIAL_KEY`，按标准 Base64 解码，长度必须是 32 字节。否则错误是 `ErrProjectCredentialKey`，文案为「请为平台配置 AGENTFLOW_PROJECT_CREDENTIAL_KEY（Base64 编码的 32 字节密钥）」。HTTP 层把这个错误映射成 503。

![项目凭据管理的空列表](../assets/images/practice/ch05-credentials.png)

*项目凭据管理。这一页能打开，说明不是上面的 503；列表是空的，当前项目还没有凭据。*

安装脚本和 `./start.sh pull` 在值为空时会写一把，已有非空值会保留。自己部署时：

```bash
openssl rand -base64 32
```

把输出放进平台环境，多实例共用同一把，并跟数据库备份放在一起。换钥匙之后，每条旧凭据都要重新输入全部值。留下空白的字段，要求旧密文仍能用当前钥匙解开，否则更新失败。

密文是 AES-GCM。关联数据是 `loopforge/project-credential/v1`、项目 id 和凭据 id。列表接口 `Omit("ciphertext")`，浏览器拿不到值。

## 5.2 更新时不带 value 才保留原值

字段结构是 `ProjectCredentialVariableInput`：`name`、`previousName`、`value`。`value` 的类型是指针。保存逻辑是：

| JSON | 结果 |
| --- | --- |
| 不写 `value`，或写 `null` | 指针是 nil，用上一份密文里的值 |
| `"value": ""` | 指针不是 nil，空字符串会被拒绝，文案是「请填写有效的 … 值」 |
| `"value": "新令牌"` | 替换 |

「某个字段不带 value 就保留原值」指的是省略或 null，不是空字符串。改名时用 `previousName` 去旧表里取原值，再存到新的 `name`。

类型只有四种：`username-password` 两个字段，`token` 一个字段，`aksk` 两个或三个字段，`custom` 一到十六个。变量名要匹配 `^[A-Za-z_][A-Za-z0-9_]{0,127}$`。保留名包括 `PATH`、`HOME`、`HTTPS_PROXY`、`HTTP_PROXY`、`NO_PROXY`、`ALL_PROXY`，以及 `AGENTFLOW_`、`LOOPFORGE_`、`GITHUB_`、`GH_`、`OPENAI_`、`ANTHROPIC_`、`CODEX_` 等前缀。`OPS_MCP_TOKEN` 可以用。`HTTPS_PROXY` 不能当作项目凭据。

合计明文不超过 64 KiB。一次最多绑定 16 条凭据。

谁能看、谁能改：平台管理员和项目拥有者既能用也能管。`maintainer` 能管。`member` 只能用。`viewer` 不行。归档项目不行。

## 5.3 值在领取任务时才解密

流程快照冻结的是 `projectCredentialIds`。`runnerTaskClaim` 在沙箱校验通过之后调用 `runnerTaskProjectCredentialEnv`，再 `ResolveRunProjectCredentialEnv`。后者按运行责任人的权限，从数据库现读明文，放进这次领取响应的 `projectCredentialEnv`。响应带 `Cache-Control: no-store`。

因此：

| 动作 | 已经在跑的节点 | 下一次领取 |
| --- | --- | --- |
| 轮换令牌，省略没改的字段 | 已经拿到旧值的进程不会中途改环境 | 用新值 |
| 停用凭据 | 当前进程仍握着旧环境 | 领取失败 |
| 改流程又绑了另一条凭据 | 旧运行的快照 id 列表不变 | 新运行用新列表 |

任务若带了 id 但响应里没有环境，runner 直接失败，文案是「未收到任务绑定的项目凭据」。机器版本低于 `0.12.1`（`RunnerVersionProjectCredentials`）会被拒绝。通用模板上解析凭据会要求先复制到当前项目。

案例里的令牌名是 `ops-mcp-runtime`，变量 `OPS_MCP_TOKEN`。脚本版运行没有绑定它。真模型版若实现步骤要调用带鉴权的接口，再绑。健康检查示例不需要。

## 5.4 从当前节点重试，上游留着

`Retry` 的注释写明：从选定节点重开，保留原运行、已成功的上游节点和冻结产物。手动重试在自动次数用尽后再给一次。`nodeID` 为空则从被打断的节点继续。接口是 `POST /api/runs/:id/retry`，体是 `HumanDecision`：`nodeId`、`reason`、`context`。

自动重试的比较是 `attempt < max(1, node.MaxAttempts)`。0 也至少按 1。下列失败不会自动再试：工作区控制配置错误、产物写入失败、达到最大轮数、校验失败、工作目录挂载失败。

设计器新建节点时 `web/app/flows.js` 写入 `maxAttempts: 1`。作者那次 review 配的是 2，两次都耗尽。那是第 8 章的故障，不是这次脚本运行。脚本版 `SAIL-1` 的墙钟时间约 111 秒，等待约 3 秒，因为审批是接口立刻点的。

工作区空闲后会被回收。`SAIL-1` 结束后再读 `ship-result.txt`，接口返回 410，文案是「工作区已回收」。产物清单仍在运行记录里，共 11 个，包括 `proposal`、`design`、`change-notes`、`review-notes`、`pytest-log`、`delivery/mr.md`、`ship-result.txt`，以及两道门各自的 `human-context` 和 `decision`。要看文件正文，得在回收前打开，或按界面恢复快照。本书没有在回收后伪造文件内容。

## 5.5 跟踪器不是 Jira

`PullAll` 的注释写「拉取工蜂 issue 和 TAPD story」。函数体里，仓库 `provider == "github"` 时还会 `pullGitHubIssues`。工蜂仓库要有 `gongfengProjectId`。TAPD 另走 `pullTAPDStories`。注释还写：交付状态属于独立的 MR 同步，一次跟踪器拉取不能借事后对账改掉本地生命周期。

`ExternalRef.Source` 的注释是 `gongfeng, tapd`。`TrackerClosed` 额外认识 `github`。身份块只把 `tapd` 和 `gongfeng` 印成产品名，其他来源印成「本地」。所以 `PROJ-123` 不能填进 `source` 假装成工蜂。

MR 状态由 `StartMRStateSync` 每 5 分钟跑一次（`mrDeliverySyncInterval`）。注释写从工蜂 MCP 刷新合并状态。GitHub 的拉取结构在 `github.go`。没有找到一条「MR 已合并」就向外 POST 的通用 webhook。企业微信群机器人是通知渠道，请求发往企业微信的固定地址，不是合并回调。

因此：合并请求进了默认分支之后，Jira 不会自己变成「待发版」。那一步要么人做，要么第 8 章那种轮询加显式标志。

需求上的基线：单仓库用 `baseBranch`。多个仓库必须用 `repositoryBranches`，否则保存报「baseBranch 仅支持单个代码仓库」。`WorkBranchForRepository` 先查分仓库表，只有一个仓库时才回落到 `baseBranch`。`SAIL-1` 没有绑仓库，`baseBranch` 为空。

## 5.6 主界面把 mermaid 当代码，对话子应用会画

`web/app.js` 的 `renderMarkdown` 把所有围栏交给 `highlightCode`，不看语言是不是 `mermaid`。2026-12-10 的源码里，`web/app.js` 搜不到 mermaid。`chatbot/src/code-block.js` 把 `mermaid` 放进 `VISUAL_LANGUAGES`。

上游 issue [Tencent/LoopForge#2008](https://github.com/Tencent/LoopForge/issues/2008) 要求审批和产物预览里渲染 mermaid。PR [#2009](https://github.com/Tencent/LoopForge/pull/2009) 在做这件事。2026-12-10 两者都是打开状态，没有合并。本书的章节图是给这本书的站点用的，不是 LoopForge 审批页里的图。在 0.4.5 里评审 `design.md`，请把图当成源码读，或放到对话里看。

预览构建不是第五种存储类型。`preview.enabled` 为真时注入节点 `af-preview-build`，类型在设计器里写成 agent。`ops-check` 没有静态站点，两份流程 JSON 都没有打开预览。

## 本章小结

1. 503 是缺 32 字节密钥，不是凭据格式错。
2. 省略 `value` 保留原值。空字符串会被拒绝。
3. 快照只冻 id。领取任务时才解密。runner 需 0.12.1。
4. 重试留在同一次运行。`SAIL-1` 的工作区后来被回收，产物名还在记录里。
5. 跟踪器是 GitHub、工蜂、TAPD。合并状态 5 分钟轮询。主界面不画 mermaid。

下一步是第 6 章：这些能力怎么按阶段引进团队，而不是第一天就全开。

## 验收清单

- [ ] 说出写凭据返回 503 时要检查哪一个环境变量，以及钥匙长度。
- [ ] 区分省略 `value` 和 `"value": ""`。
- [ ] 说明为什么 `HTTPS_PROXY` 不能做成项目凭据。
- [ ] 指出 `SAIL-1` 的执行位置是平台上的 `generic-docker`，不是 `starsail-linux`。
- [ ] 说出 MR 合入不会自动调用 Jira。
- [ ] 指出 2026-12-10 时 issue 2008 和 PR 2009 仍是打开的。

## 参考速查

理解主线不依赖本节。

| 路径 | 作用 |
| --- | --- |
| `POST /api/runs/:id/retry` | 从节点重试，保留上游 |
| `POST /api/runs/:id/approve` | 通过人工关口 |
| `GET /api/runners?mine=1` | 看自己的执行机器 |
| `GET /runners/agentflow-runner?os=linux&arch=amd64` | 下载 runner 二进制 |

凭据种类：`username-password`、`token`、`aksk`、`custom`。

## 延伸阅读

- 第 6 章：先单仓库、干跑，再多角色。
- 第 8 章：Jira 回写和 Codex 超时，都用这一章的边界来解释。
- [demo/README.md](../demo/README.md)：脚本版、Claude Code 版和可选的 Codex 版怎么导入。
- `docs/deployment.md` 的 Project credentials 小节：钥匙轮换的原文。
