---
chapter: 3
title: 查单工具
source: reference.langchain.com/python/langchain/agents/create_agent
---

# 第 3 章 查单工具

> 本章导读：标签还不能回答客户。物流句里的 `OD-2049` 要去订单数据里查出运单和天数。这一章先写工具 `lookup_order`，再用手写循环走一轮，最后看 `create_agent` 编译出来的节点。预置代理的节点是 `model` 和 `tools`。开单、退款、条件边都不在这张图上。读完本章，你能对上查单的字段行，并说出下一章为什么要自己画图。

## 3.1 未知订单返回 NOT_FOUND

工具是一个普通函数加上参数说明。订单只有 `OD-2049` 一笔，未知订单号返回四个字母，不另外编一笔。源码在 [demo/xiaofan_graph/tools_agent.py](../demo/xiaofan_graph/tools_agent.py)，订单正文仍在 [orders.py](../demo/xiaofan_graph/orders.py)。

```python
@tool
def lookup_order(order_id: str) -> str:
    """按订单号查询星帆出海的订单。未知订单号返回 NOT_FOUND，不要编造。"""
    record = lookup_order_record(order_id)
    if record is None:
        return "NOT_FOUND"
    return record_as_text(record)
```

`OD-2049` 的返回是一行字段：商家海岸优品、状态 `shipped`、承运云途、运单 `YT-2049-88`、发出日 `2026-11-18`、已过 9 天、承诺 7 天、`delayed=true`。这里的 `true` 是小写，因为 `record_as_text` 把布尔格式化成了字符串。退款和开单不是这个工具的事，函数列表里只有查单。

## 3.2 一轮：人，工具调用，工具结果，再一句

假模型换成 `GenericFakeChatModel` 的子类。`create_agent` 会调用 `bind_tools`，库存的假模型没有这个方法，子类让它返回自己。脚本是一个迭代器，第一项是一次工具调用，第二项是写好的中文句子。模型不读对话，句子在工具执行之前就在迭代器里。

手写循环把这四步摆开：

```python
def run_manual_loop() -> list:
    model = scripted_model().bind_tools([lookup_order])
    messages = [HumanMessage(content="查一下订单 OD-2049 的物流")]
    ai = model.invoke(messages)
    messages.append(ai)
    for call in ai.tool_calls:
        messages.append(ToolMessage(
            content=lookup_order.invoke(call["args"]),
            tool_call_id=call["id"],
        ))
    messages.append(model.invoke(messages))
    return messages
```

四条消息的类型是 `HumanMessage`、`AIMessage`、`ToolMessage`、`AIMessage`。工具调用的编号 `call_od_2049` 写在源码里，用来让 `ToolMessage` 对上那一次调用。最后一句是「订单 OD-2049 已延误。运单 YT-2049-88，已过 9 天。」它提到延误，是因为脚本这么写。工单句还没有出现。

## 3.3 create_agent 停在工具循环

同一套脚本交给 `create_agent`，再跑一轮。系统提示写在参数 `system_prompt` 里，假模型不读它。返回的消息列表里也没有 `SystemMessage`：系统句是调用模型时临时放在前面的，不进结果状态。

```python
agent = create_agent(
    scripted_model(),
    tools=[lookup_order],
    system_prompt="你是星帆出海客服小帆。只根据工具结果回答，不要编造运单。",
)
```

另一次不带系统提示的构造只用来看节点名。图上是 `__start__`、`model`、`tools`、`__end__`。没有 `classify`，没有 `draft`，没有 `gate`。那些名字从第 4 章的 `StateGraph` 才开始。查单能在预置代理里走通一轮，售后的分流和等人点头要写在自己的边上。

## 3.4 你应该看到

`python run_all.py` 里这一段是：

```text
## xiaofan_graph.tools_agent
tool_missing NOT_FOUND
manual_types ['HumanMessage', 'AIMessage', 'ToolMessage', 'AIMessage']
manual_tool order_id=OD-2049 merchant=海岸优品 status=shipped carrier=云途 tracking=YT-2049-88 shipped_at=2026-11-18 elapsed_days=9 promised_days=7 delayed=true
manual_final 订单 OD-2049 已延误。运单 YT-2049-88，已过 9 天。
agent_types ['HumanMessage', 'AIMessage', 'ToolMessage', 'AIMessage']
agent_final 订单 OD-2049 已延误。运单 YT-2049-88，已过 9 天。
agent_nodes ['__start__', 'model', 'tools', '__end__']
```

`tool_missing` 是直接调用 `OD-0000`。`manual_tool` 是 `OD-2049` 的字段行。`agent_final` 和 `manual_final` 相同，因为两边各用了一份相同的脚本。`agent_nodes` 是图的形状，那一次构造没有再查单。

## 走到哪了

```mermaid
flowchart LR
  A["✓ 客户三句话"] --> B["分类<br/>先关键词"]
  B -.-> C["✓ 链 · 辅线"]
  B --> D["✓ 查单工具"]
  D --> E["直线图<br/>classify → lookup → draft"]
  E --> F["条件边分流"]
  F --> G["检查点 / 线程"]
  G --> H["interrupt 开单"]
  H --> I["三条路径验收"]
```

*图 3-1　查单工具已经能返回运单。分类和直线图还没写。*

### 本章自查

若有人说「小帆已经是 Agent，可以开单了」，让他指出节点列表里的开单节点。打印出来的四个名字里没有。下一章把分类、查单、草稿收成三条直线边，而且不再调用模型。
