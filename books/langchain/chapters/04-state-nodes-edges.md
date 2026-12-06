---
chapter: 4
title: 状态、节点与边
source: 原创（依据 books/langchain/demo/xiaofan_graph/linear.py 与 orders.py；langgraph 1.2.24）
---

# 第 4 章 状态、节点与边

> 本章导读：物流句这次不进模型。林舟用关键词写下意图，从订单数据写下是否延误，再拼出给坐席看的草稿。三个节点各交回自己的键，图负责合并。边是直线：`classify` 之后总是 `lookup`，`lookup` 之后总是 `draft`。读完本章，你能对上 `linear_draft` 那一整句，并说明下一次 `invoke` 不会记得这一次。

## 4.1 五个键，入口只给 text

状态里不放消息列表。本章只有业务键。`total=False` 让缺键合法，所以 `invoke` 可以只传入 `text`。源码在 [demo/xiaofan_graph/linear.py](../demo/xiaofan_graph/linear.py)。

```python
class SupportState(TypedDict, total=False):
    text: str
    order_id: str
    intent: str
    delayed: bool
    draft: str
```

节点返回的是补丁，只含自己写下的键。图把补丁并进当前状态，没提到的键保持原样。

| 键 | 谁写入 | 谁读取 |
| --- | --- | --- |
| `text` | 调用方 | `classify` |
| `order_id` | `classify` | `lookup` |
| `intent` | `classify` | `draft` |
| `delayed` | `lookup` | `draft` |
| `draft` | `draft` | 调用方 |

## 4.2 分类看关键词，查单只抄 delayed

`classify` 不调用第 2 章的链。物流句在两边都得到 `shipping_delay`，原因不同：链是假模型的固定回复，这里是关键词。

```python
def classify(state: SupportState) -> dict:
    text = state.get("text", "")
    if "退款" in text:
        intent = "refund"
    elif ORDER_ID in text or "物流" in text:
        intent = "shipping_delay"
    else:
        intent = "other"
    order_id = ORDER_ID if ORDER_ID in text else ""
    return {"intent": intent, "order_id": order_id}
```

「退款」优先。一句里同时出现「退款」和「物流」，会标成 `refund`。三条固定客户话没有这种重叠。

`lookup` 只做一件事：`order_id` 是 `OD-2049` 时，把 `ORDER["delayed"]` 抄进状态。9 天和 7 天写在草稿里给人看，代码不在这里比较这两个数。对不上订单号时写入 `False`。本章的直线一定会执行 `lookup`，所以走完之后 `delayed` 总有布尔值。

## 4.3 草稿有四句，边还不看意图

`draft` 按意图和延误挑选一句话。物流且已延误时，句子里有云途、`YT-2049-88`、`2026-11-18`、已过 9 天、承诺 7 天，然后是「拟开立工单」和工单句、团队 `xbd-seashore-cs-team`。拟开立还不是开出，状态里也还没有 `ticket` 键。

另外三句留给后面的章节复用：退款是「拟为订单 OD-2049 登记退款申请。退款不会自动执行。」；物流但没有可判定的延误，就请人核对订单号；其余是「已记下。请给出订单号，或说明是物流还是退款。」本章的 `main` 只送进物流句，终端里只出现第一句。

四条边写死顺序，不读 `intent`：

```python
builder.add_edge(START, "classify")
builder.add_edge("classify", "lookup")
builder.add_edge("lookup", "draft")
builder.add_edge("draft", END)
```

退款句和周末句若送进这张直线，也会经过 `lookup`。要按意图绕开查单，是下一章的条件边。`compile()` 没有检查点。再 `invoke` 一次是另一次计算，不会记得这次的草稿。`draw_mermaid()` 的字符串里能找到节点名 `classify`，`linear_mermaid_has_classify` 因此为 `True`。

## 4.4 你应该看到

```text
## xiaofan_graph.linear
linear_intent shipping_delay
linear_order OD-2049
linear_delayed True
linear_draft 订单 OD-2049 由云途承运，运单 YT-2049-88，2026-11-18 发出，已过 9 天，超过承诺的 7 天。拟开立工单：售后升级：订单 OD-2049 客户投诉物流延迟。团队 xbd-seashore-cs-team。
linear_mermaid_has_classify True
```

`linear_delayed` 后面的 `True` 是 Python 布尔的打印。第 3 章工具行末尾的 `delayed=true` 是小写字符串。两处说的是同一笔订单，格式不同。`linear_draft` 里的工单句还包在「拟开立工单」里面。

## 走到哪了

```mermaid
flowchart LR
  A["✓ 客户三句话"] --> B["✓ 分类<br/>先关键词"]
  B -.-> C["✓ 链 · 辅线"]
  B --> D["✓ 查单工具"]
  D --> E["✓ 直线图<br/>classify → lookup → draft"]
  E --> F["条件边分流"]
  F --> G["检查点 / 线程"]
  G --> H["interrupt 开单"]
  H --> I["三条路径验收"]
```

*图 4-1　关键词分类和直线图都已经走完。下一章让边开始看意图。*

### 本章自查

用自己的话走一遍物流句：`classify` 写下 `shipping_delay` 和 `OD-2049`，`lookup` 写下 `True`，`draft` 拼出带运单号的那一句。若希望退款不要进 `lookup`，直线边做不到，去下一章。
