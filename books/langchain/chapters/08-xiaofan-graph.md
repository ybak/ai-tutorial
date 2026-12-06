---
chapter: 8
title: 小帆的售后图
source: 原创（贯穿案例 OD-2049，2026-11-27 demo）
---

# 第 8 章 小帆的售后图

> 本章导读：入口不再增加节点。海岸优品的三句话走第 7 章那张图：物流在 `thread-shipping` 上由林舟同意，工单留下；退款在 `thread-refund` 上被拒绝，工单是空字符串；周末在 `thread-other` 上不暂停。读完本章，你能把这张图复述出来，并用六行 `e2e_` 验收三条路径。

## 8.1 同一张图

[app.py](../demo/xiaofan_graph/app.py) 只调用 `build_hitl`、`pause` 和 `finish`。分类、查单、草稿、`interrupt` 都留在 [hitl.py](../demo/xiaofan_graph/hitl.py)。决定和备注与第 7 章相同，线程名换成了教学用的三个名字。每次 `build_hitl()` 自带一个 `InMemorySaver`，三次调用互不覆盖。

```mermaid
flowchart LR
  A["classify<br/>关键词"] --> B{"物流且有单号"}
  B -->|是| C["lookup"]
  B -->|否| D["draft"]
  C --> D
  D --> E{"退款，或已延误"}
  E -->|是| F["gate<br/>interrupt"]
  E -->|否| G["结束"]
  F --> H["Command<br/>同意才写入工单"]
  H --> G
```

*图 8-1　小帆的售后图。周末句在草稿后结束，物流和退款停在 gate。*

| 路径 | 线程 | 验收时看到的决定 |
| --- | --- | --- |
| 物流句，林舟同意 | `thread-shipping` | 载荷里的工单句还在；恢复后 `ticket` 等于这句，`e2e_shipping_opened` 为 `True` |
| 退款句，先安抚、不退款 | `thread-refund` | `decision` 为 `rejected`，`ticket` 是空字符串 |
| 周末句 | `thread-other` | 意图 `other`，返回值里没有 `__interrupt__` |

`e2e_shipping_ticket` 打印的是暂停载荷里的工单句，人点头写进状态的证据是下一行 `e2e_shipping_opened`。退款的同意这次没有跑。`gate` 在同意且意图属于物流或退款时，写入的仍是那句物流工单。

## 8.2 你应该看到

```text
## xiaofan_graph.app
e2e_shipping_ticket 售后升级：订单 OD-2049 客户投诉物流延迟
e2e_shipping_opened True
e2e_refund_decision rejected
e2e_refund_ticket_empty True
e2e_other_intent other
e2e_other_interrupted False
```

## 8.3 这张图没有接上的系统

下面这些不在 `run_all.py` 里。细节和该去哪本书，见书首的同一张表。

| 没有接上的 | 本书里的事实 |
| --- | --- |
| 厂商模型和 `llm.example.com` | 第 2、3 章用假模型。`init_chat_model` 停在 `ImportError` |
| Langfuse | 没有初始化 SDK |
| MCP | `lookup_order` 是进程内函数 |
| AgentScope Java | 平台上的小帆不在这张 Python 图里 |
| Postgres、界面 | 检查点只演示了内存和临时 SQLite。恢复值是字典 |

## 走到哪了

```mermaid
flowchart LR
  A["✓ 客户三句话"] --> B["✓ 分类<br/>先关键词"]
  B -.-> C["✓ 链 · 辅线"]
  B --> D["✓ 查单工具"]
  D --> E["✓ 直线图<br/>classify → lookup → draft"]
  E --> F["✓ 条件边分流"]
  F --> G["✓ 检查点 / 线程"]
  G --> H["✓ interrupt 开单"]
  H --> I["✓ 三条路径验收"]
```

*图 8-2　八步都已走过。虚线的链仍是辅线，终局是上面那张售后图。*

### 本章自查

合上书复述一遍：关键词分类，物流才查单，草稿之后退款或已延误才 `interrupt`，同一个线程上用 `Command` 决定开不开单，周末句直接结束。六行 `e2e_` 就是这三句话的验收。
