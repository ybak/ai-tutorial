# LangChain 与 LangGraph：把一次售后写成链，再写成图

> 状态：**成稿**。8 章。Python。2026-11-27 在本环境用 Python 3.12 安装 `langchain==1.5.2`、`langgraph==1.2.24`、`langchain-core==1.8.5`、`langgraph-checkpoint-sqlite==3.1.3`，并跑通 [demo/](demo/README.md) 的 `python run_all.py`。链和 `create_agent` 用假模型。分类、查单、条件边、检查点和人工确认是确定性 Python。

署名只用虚构名林舟。不要在书稿、配置或示例组织名里写真实作者姓名。

bookId 用 `langchain`。这本书同时写组合（LangChain）和图运行时（LangGraph），书架上按一个产品名占一条 URL。站点路径是 `/langchain/`。

英文稿仍是 2026-11-27 的对照译本，没有随这次压缩重译。中英文章节文件名仍一一对应，正文长度和代码围栏不再逐段对齐。

## 定位

星帆出海已经有 Java 侧的客服 Agent 小帆（→ agentscope-java 书），也有模型网关（→ litellm 书）。有些编排写在 Python 里：先把一句话分成「物流延误 / 退款 / 其他」，再查订单 `OD-2049`，延误成立才起草工单，工单要人点头才算开出。

一条路，一章一步：

客户三句话 → 分类（先关键词；第 2 章的链是辅线） → 查单工具 → 直线图 `classify` → `lookup` → `draft` → 条件边分流 → 检查点 / 线程 → `interrupt` 开单 → 三条路径验收

`create_agent` 返回的是一张工具循环图，节点是 `model` 和 `tools`。售后图的终局是第 8 章那张自己的图，不是这张预置图。每章末尾用同一张进度图打勾。

## 读者

要在业务代码里接大模型的 Python 开发者。你写过函数和类型注解，还没把「Agent」拆成链和图。Java 中台可以只读第 1 章和第 8 章，看同一张订单在 Python 侧停在哪里。测试按 demo 的 `run_all.py` 复跑，这条路径不需要厂商密钥。

## 贯穿案例

名称、单号、工单句与 [AgentScope Java 书](../agentscope-java/README.md)、[LiteLLM 书](../litellm/README.md) 对齐。固定值在 [demo/xiaofan_graph/orders.py](demo/xiaofan_graph/orders.py)。

| 项 | 值 |
| --- | --- |
| 平台 | 星帆出海 |
| 客服 Agent | 小帆 |
| 工程师 | 林舟 |
| 商家 | 海岸优品，namespace `seashore-main` |
| 订单 | `OD-2049` |
| 承运与运单 | 云途，`YT-2049-88`，2026-11-18 发出 |
| 时效 | 承诺 7 天，已过 9 天，`delayed=true` |
| 工单 | 「售后升级：订单 OD-2049 客户投诉物流延迟」 |
| 团队 | `xbd-seashore-cs-team` |
| 三条客户话 | 「订单 OD-2049 物流延迟，请处理」；「订单 OD-2049 我要退款」；「你们周末上班吗」 |

物流字段是这本书为了让查单有稳定返回值而补上的。工单句和订单号没有改。

## 章节

| 章 | 一篇话 | 文件 |
| --- | --- | --- |
| 1 | 链走一次调用，图才会分路、暂停、续跑 | [chapters/01-chain-or-graph.md](chapters/01-chain-or-graph.md) |
| 2 | 假模型上的第一条链，分类的辅线 | [chapters/02-first-chain.md](chapters/02-first-chain.md) |
| 3 | 查单工具；`create_agent` 还不是售后图 | [chapters/03-tools-and-agent.md](chapters/03-tools-and-agent.md) |
| 4 | 关键词分类，直线 `classify` → `lookup` → `draft` | [chapters/04-state-nodes-edges.md](chapters/04-state-nodes-edges.md) |
| 5 | 条件边分流，有界循环与递归上限 | [chapters/05-conditional-and-cycles.md](chapters/05-conditional-and-cycles.md) |
| 6 | 线程、内存检查点、SQLite 跨进程 | [chapters/06-checkpoints.md](chapters/06-checkpoints.md) |
| 7 | 开单前 `interrupt`，用 `Command` 恢复 | [chapters/07-human-in-the-loop.md](chapters/07-human-in-the-loop.md) |
| 8 | 三条客户话走同一张图 | [chapters/08-xiaofan-graph.md](chapters/08-xiaofan-graph.md) |

本地复跑见 [demo/README.md](demo/README.md)。

## 没接上的系统

全书只在这里列一次。各章若碰到边界，指回这张表，不再单独写成一节。

| 没有接上的 | 本书里的事实 | 接着去哪 |
| --- | --- | --- |
| 厂商模型、`langchain-openai` | 未安装。第 2 章 `init_chat_model("openai:gpt-4o-mini")` 抛出 `ImportError` | [LiteLLM](../litellm/README.md)。网关域名 `llm.example.com`，本书没有发请求 |
| 假模型的回复 | `FakeListChatModel` / `GenericFakeChatModel` 按脚本返回。第 2 章不读原文，第 3 章的最终句写在迭代器里 | 官方说明：https://docs.langchain.com/oss/python/langchain/test/unit-testing |
| Langfuse | 没有初始化 SDK，没有 trace | [Langfuse](../langfuse/README.md) |
| MCP | `lookup_order` 是进程内函数 | [MCP](../mcp/README.md) |
| AgentScope Java | 平台上的小帆、会话和 Java 部署不在这张 Python 图里 | [AgentScope Java](../agentscope-java/README.md) |
| Postgres 及其他耐久库 | 第 6 章只跑了 `InMemorySaver` 和临时目录里的 SQLite，进程结束文件即删 | 生产环境自己换检查点实现 |
| 界面、截图、JavaScript | 恢复值是字典。没有截图，也没有并行的 JS 教程 | [CopilotKit](../copilotkit/README.md) 把 LangGraph 接到前端 |
| 退款的同意分支 | 没有跑。`gate` 在同意且意图属于物流或退款时，写入的仍是上面那句物流工单 | 保持这一句工单，不要为了「显得完整」再跑一次同意 |

## 许可

- LangChain 与 LangGraph 以 MIT 许可发布。本书不随仓库分发它们的源码，只写学习用的调用代码。
- 本书正文是学习整理，随本仓库 Apache-2.0 分发。与 LangChain 项目方无隶属关系。

元数据（bookId / title / tagline）以 [`build/books/registry.mjs`](../../build/books/registry.mjs) 为准。
