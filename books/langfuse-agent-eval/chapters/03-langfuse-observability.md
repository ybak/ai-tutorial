---
chapter: 3
title: 把测评证据放进 Langfuse
source: Langfuse 自托管实测与 Agent 测评网页课程
---

# 第 3 章 把测评证据放进 Langfuse

> 本章导读：将上一章的样本、运行、证据和版本对齐到四个入口。Linux、Windows 使用同一个读图顺序，实际部署步骤见原 Langfuse 书第 2 章。

## 3.1 本书实测环境与演示资产

记录来自真实自托管 Langfuse v4.76.0、Python SDK 5.2.0，实测模型为智谱 GLM-5.3-Flash。书中截图同时涉及 legacy UI 与新版 UI，所以同名入口位置可能不同。保留 `-demo` 命名以区分原书素材。

| 对象 | 演示名称 | 去哪里看 |
|---|---|---|
| 样本契约 | `after-sales-qa-demo` | Datasets → Items |
| 历史基线、回归 | `demo-baseline-v1`、`demo-gate-v2`，都有时间戳后缀 | Experiments |
| 实际执行过程 | 一次应答一条 trace，回放用 `canary:v1`、`canary:v2` 标签 | Tracing |
| Prompt 模板 | `after-sales-agent-demo` | Prompts → Versions |

## 3.2 版本、标签和实际使用之间的关系

打开 **Prompts → after-sales-agent-demo → Versions**。左栏是版本与标签，右栏是选中版本的内容。

![Prompt 版本实拍：左栏显示第 2 版 latest 和第 1 版 production，右栏显示选中模板](../assets/images/prompt.png)

*图 3–1　自托管 Langfuse 实拍。截图的 latest 指向 v2，production 指向 v1。标签与版本需要分别读。*

实验要固定实际版本。基线指定版本 1，回归指定版本 2。若托管 Prompt 获取、编译失败或版本不符，该实验样本应失败，并在汇总前检测返回行数。在线回放也从 generation 回读实际版本。若 v2 已挂 latest，调用只按 production 解析时仍会得到 v1。

## 3.3 Trace 结构与查找顺序

```mermaid
flowchart TB
  T["外层 experiment-item-run"] --> A["support-agent-answer"]
  A --> G1["GENERATION · 决定调用工具"]
  A --> C["tool-call · Input 与 Output"]
  A --> G2["GENERATION · 最终回答"]
  T --> S["experiment-item-evaluation · ev_recall 等"]
```

*图 3–2　实验 trace 的教学视图。节点实际排序以运行时间为准，独立在线回放没有实验外层。*

实验页能看到分数，再用对应条目的 trace 查某一次调用。在左侧树选择节点，右侧 Preview 查看它的输入与输出。若使用 observations API，请传字段组，例如 `core,basic,io`，按时间顺序读取；工具输出常需解析 JSON 字符串，最终生成通常在 message 的 `content`。截图中的 toolbar 会随 UI 和节点类型变化。

### 本章自查

如果 template 页面上看到 v2 是 latest，如何验证某条历史实验真的跑了 v2？去那条 trace 的生成节点看关联的 Prompt 版本，或者按 trace ID 从 SDK 读出 generation 的 prompt 名和版本。

## 3.4 自托管项目的最小接入单

使用原 Langfuse 书第 2、3 章部署并接入 SDK。在 Langfuse 项目设置中为演示准备项目级公钥和私钥，然后在运行环境配置 `LANGFUSE_PUBLIC_KEY`、`LANGFUSE_SECRET_KEY` 和 `LANGFUSE_HOST`。模型 API Key 由模型客户端单独读取。把凭据留在环境中，不写入代码、截图或数据集。自托管时先验证健康端点和 SDK 认证，然后用一个会调用工具的请求确认模型链路可用。

按下面的顺序对照 Tracing 页面：

1. 给 Agent 入口加 `observe(name="support-agent-answer")`，使同一请求有一个稳定节点名。
2. 用 `langfuse.openai` 包装的客户端发起模型请求，记录 generation、耗时和 token。
3. 为实际工具执行加 `observe(name="tool-call")`，确保出参也被记录。
4. 随调用带上 session 和 tag。加载 Prompt 后，要把托管对象传给属性传播层，以便查实际版本。
5. 短进程退出前调用 `flush()`，再回到 UI 看一条完整 trace。若没有新 trace，按健康、鉴权、模型和 flush 四处逐段排查。
