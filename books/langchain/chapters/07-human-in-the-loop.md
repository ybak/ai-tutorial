---
chapter: 7
title: 人工介入
source: 原创（依据 books/langchain/demo/xiaofan_graph/hitl.py；langgraph 1.2.24）
---

# 第 7 章 人工介入

> 本章导读：退款和开单不能在同一次调用里做完。人工介入（Human-in-the-Loop）是图在 `gate` 里调用 `interrupt`，把已经写好的草稿交给人，再用同一线程上的 `Command` 把决定送回来。物流句会停下，草稿里已经有运单 `YT-2049-88`。同意后工单句留下。退款句也会停下，拒绝后工单是空字符串。周末那句不进 `gate`。读完本章，你能按三句话说出谁该停、停住时人看见什么、恢复之后状态里有什么。

## 7.1 草稿先写好，人才能点头

这张图从第 5 章的分路长出来，状态多了 `decision` 和 `ticket`。分类仍是关键词，查单仍只认 `OD-2049`。节点写在 [demo/xiaofan_graph/hitl.py](../demo/xiaofan_graph/hitl.py) 里，规则与前两章相同。退款草稿多了一句「需要人工确认」。

`classify` 之后：物流延误且已有订单号才去 `lookup`，其余直接 `draft`。`draft` 之后再分一次：

```python
def route_after_draft(state: HitlState) -> Literal["gate", "end"]:
    if state.get("intent") == "refund":
        return "gate"
    if state.get("intent") == "shipping_delay" and state.get("delayed"):
        return "gate"
    return "end"
```

退款一律进入 `gate`。物流只有已经延误才进入。周末句两个条件都不中，图在草稿之后结束。要等人的是退款，以及已经成立的延误，不是每一次工具调用。静态的 `interrupt_before` 可以停在预置代理的 `model` 或 `tools` 之前；本章用的是 `gate` 里面的 `interrupt()`。

## 7.2 interrupt 返回之后才写工单

`gate` 先把草稿、订单号、意图和工单句交给 `interrupt`。人还没回来时，`invoke` 就带着 `__interrupt__` 返回。恢复时这个节点从头再执行，所以写工单放在 `interrupt` 拿到决定之后。

```python
def gate(state: HitlState) -> dict:
    decision = interrupt({
        "order_id": state.get("order_id", ""),
        "intent": state.get("intent", ""),
        "draft": state.get("draft", ""),
        "ticket": TICKET,
    })
    approved = bool(decision.get("approved"))
    note = decision.get("note") or ""
    ticket = TICKET if approved and state.get("intent") in {"shipping_delay", "refund"} else ""
    draft_text = state.get("draft", "")
    if note:
        draft_text = f"{draft_text} 备注：{note}"
    return {
        "decision": "approved" if approved else "rejected",
        "ticket": ticket,
        "draft": draft_text,
    }
```

同意并且意图是物流或退款时，写入的工单句仍是那一句物流工单。这次运行把退款恢复成拒绝，没有跑过退款的同意。`pause` 和 `finish` 用的是同一个 `thread_id`：前者 `invoke` 客户原文，后者 `invoke` 一个 `Command(resume=...)`。检查点是 `InMemorySaver`，暂停和恢复在同一次进程里。

| | 物流 | 退款 | 周末 |
| --- | --- | --- | --- |
| 线程 | `xiaofan-OD-2049` | `xiaofan-OD-2049-reject` | `xiaofan-other` |
| 查单 | 进 `lookup` | 不进 | 不进 |
| 进人 | 进 `gate` | 进 `gate` | 不进 |
| 恢复 | `approved` 为真，备注「林舟确认开单」 | `approved` 为假，备注「先安抚，不退款」 | 没有恢复 |
| 结果 | `ticket` 等于工单句 | `ticket` 是空字符串 | 没有 `__interrupt__`。草稿是「已记下……」 |

物流和退款各用一次新的 `build_hitl()`，因此各有自己的内存保存器。周末句直接看返回字典里有没有键 `__interrupt__`。`other_interrupted` 为 `False`，表示键不在。

## 7.3 你应该看到

```text
## xiaofan_graph.hitl
pause_order OD-2049
pause_intent shipping_delay
pause_ticket 售后升级：订单 OD-2049 客户投诉物流延迟
pause_draft_has_tracking True
approved_decision approved
approved_ticket 售后升级：订单 OD-2049 客户投诉物流延迟
approved_note True
rejected_decision rejected
rejected_ticket_empty True
other_intent other
other_interrupted False
other_draft 已记下。请给出订单号，或说明是物流还是退款。
```

`pause_ticket` 是停住时交给人的工单句。`approved_ticket` 是同意之后写进状态的那一句，两句相同。`pause_draft_has_tracking` 说明草稿里已经有 `YT-2049-88`，人点头时看见的是查单结果，不是一句空话。`approved_note` 为 `True`，表示备注「林舟确认开单」写进了草稿。`rejected_ticket_empty` 为 `True`，表示退款被拒绝后 `ticket == ""`。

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
  H --> I["三条路径验收"]
```

*图 7-1　开单前的暂停已经按三句话走过。下一章用同一个入口再验收一遍。*

### 本章自查

物流句停住时，工单句在 `interrupt` 的载荷里，`ticket` 要等 `Command` 回来才写入。周末句连载荷都没有。下一章不增加节点，只换三个线程名，把同一张图当作小帆的入口。
