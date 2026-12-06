---
chapter: 5
title: 条件边与循环
source: 原创（依据 books/langchain/demo/xiaofan_graph/routing.py；langgraph 1.2.24）
---

# 第 5 章 条件边与循环

> 本章导读：三句客户话不能再走同一条查单边。意图是物流延误并且已经抽出订单号，才进入 `lookup`，其余直接去 `draft`。退款和周末问询的 `delayed` 因此是缺席，打印成 `None`。另一张与订单无关的小图把计数从 0 加到 3；拿掉停条件并把递归上限设为 4，会得到 `GraphRecursionError`。读完本章，你能指出谁进了查单，以及环靠什么停下来。

## 5.1 路由函数返回下一站的名字

节点仍是第 4 章的 `classify`、`lookup`、`draft`，从 [linear.py](../demo/xiaofan_graph/linear.py) 引进来，不复制一份。选路的函数不改状态，只返回下一站。源码在 [demo/xiaofan_graph/routing.py](../demo/xiaofan_graph/routing.py)。

```python
def route_after_classify(state: SupportState) -> Literal["lookup", "draft"]:
    if state.get("intent") == "shipping_delay" and state.get("order_id"):
        return "lookup"
    return "draft"
```

```python
builder.add_edge(START, "classify")
builder.add_conditional_edges(
    "classify",
    route_after_classify,
    {"lookup": "lookup", "draft": "draft"},
)
builder.add_edge("lookup", "draft")
builder.add_edge("draft", END)
```

字典是 path map：函数返回的字符串是标签，值才是节点名。退款句里虽然有 `OD-2049`，意图不是 `shipping_delay`，所以不去查单。周末句没有订单号，也直接起草。

三条路径在一次运行里是这样：

| 客户话 | 意图 | `delayed` | 草稿里有没有工单句 |
| --- | --- | --- | --- |
| 物流 | `shipping_delay` | `True`，`lookup` 写过 | 有 |
| 退款 | `refund` | `None`，键没人写 | 没有。草稿是登记退款，并写明不会自动执行 |
| 周末 | `other` | `None` | 没有。草稿请对方补充订单号或说明意图 |

第 4 章的直线总会执行 `lookup`，对不上订单号时 `delayed` 是 `False`。这一章跳过 `lookup` 时键保持缺席，`dict.get` 得到 `None`。`None` 是「节点没跑」，`False` 是「查过，不是这笔延误订单」。

## 5.2 环要有一条通向结束的边

计数图和售后图分开编译。状态只有 `n`。`increment` 每次加一。路由在 `n < 3` 时回到 `increment`，否则返回标签 `"end"`，path map 把这个标签送到 `END`。从 `{"n": 0}` 出发，三次加一之后 `n` 为 3，3 已经不小于 3，调用返回 `{'n': 3}`。

停条件写在路由里。把路由改成永远返回 `"increment"`，图里就没有通向 `END` 的边。这次调用加上 `{"recursion_limit": 4}`，运行到步数上限时抛出 `GraphRecursionError`，消息里含有 `Recursion limit of 4`。上限是这次调用的刹车。业务上的停止仍是那条通向 `END` 的边。把上限调大，只会把异常推迟。

LangGraph 按超步推进：一个超步执行上一步选出的节点，写入补丁，再看边。本章的两张图每个超步只有一个节点。有界环在步数用完之前走到 `END`。无界环走不到。这里还没有 `interrupt`，异常也不是在等人审批。审批是第 7 章的 `gate`。

## 5.3 你应该看到

```text
## xiaofan_graph.routing
route shipping shipping_delay delayed True mentions_ticket True
route refund refund delayed None mentions_ticket False
route other other delayed None mentions_ticket False
cycle {'n': 3}
recursion_error GraphRecursionError
recursion_limit_in_message True
```

`mentions_ticket` 只表示草稿全文里有没有那句工单。退款草稿不含这句，所以是 `False`。`recursion_limit_in_message` 为 `True`，表示异常文本里找到了 `Recursion limit of 4`。图在异常之后继续，后面的章节才跑得到。

## 走到哪了

```mermaid
flowchart LR
  A["✓ 客户三句话"] --> B["✓ 分类<br/>先关键词"]
  B -.-> C["✓ 链 · 辅线"]
  B --> D["✓ 查单工具"]
  D --> E["✓ 直线图<br/>classify → lookup → draft"]
  E --> F["✓ 条件边分流"]
  F --> G["检查点 / 线程"]
  G --> H["interrupt 开单"]
  H --> I["三条路径验收"]
```

*图 5-1　三句话已经分路。图还不会在中途停住。*

### 本章自查

退款句的 `delayed` 为什么是 `None` 而不是 `False`？因为 `lookup` 没被边调度到，键就不会出现。下一章先用一张计数图把线程和检查点跑通，开单前的暂停放在第 7 章。
