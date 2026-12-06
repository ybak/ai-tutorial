---
chapter: 2
title: 第一条链
source: docs.langchain.com/oss/python/langchain/test/unit-testing
---

# 第 2 章 第一条链

> 本章导读：物流那句话如果交给模型，林舟希望只拿回一个标签。这一章把提示词、假模型和解析器用 `|` 接上，跑出 `shipping_delay`。图里真正使用的分类是第 4 章的关键词。链是辅线，用来把一次调用看清楚。读完本章，你能自己跑通这条链，并读懂终端里那一段输出。

## 2.1 客户话先进模板

系统句只做一件事：告诉模型三个标签的名字。人类消息是客户原文。模板、假模型、字符串解析器接成一条链。源码在 [demo/xiaofan_graph/chain.py](../demo/xiaofan_graph/chain.py)。

```python
SYSTEM = "只输出一个标签：shipping_delay、refund、other。"

def build_chain():
    prompt = ChatPromptTemplate.from_messages([
        ("system", SYSTEM),
        ("human", "{text}"),
    ])
    # 假模型按列表循环，不读提示词。
    model = FakeListChatModel(responses=["shipping_delay"])
    return prompt | model | StrOutputParser()
```

`invoke` 传入的字典只有键 `text`。解析器交出字符串，并不检查它是不是那三个词之一。`responses` 里只有一项，所以列表转一圈之后还是 `shipping_delay`。

`main` 里第二次 `invoke` 送进的是「这段输入假模型不会看」。返回值仍是 `shipping_delay`。假模型按写好的列表回答，不读这句输入。认「退款」两个字的是第 4 章的 `classify`。

链的末尾还试了两件会失败的事，失败本身就是这次运行的结果。这个假模型没有实现 `with_structured_output`，于是抛出 `NotImplementedError`。`init_chat_model("openai:gpt-4o-mini")` 在没装 `langchain-openai` 时抛出 `ImportError`。依赖文件里故意没有这个包。要接到 `llm.example.com`，看全书那张「没接上的系统」表，这一章到 `ImportError` 为止。

## 2.2 你应该看到

安装见 [demo/README.md](../demo/README.md)。在 `books/langchain/demo` 里执行 `python run_all.py`。链这一段是：

```text
## xiaofan_graph.chain
chain_label shipping_delay
chain_again shipping_delay
prompt_roles ['SystemMessage', 'HumanMessage']
prompt_human 订单 OD-2049 物流延迟，请处理
structured_error NotImplementedError
structured_message with_structured_output is not implemented for this model.
init_error ImportError
init_message Initializing ChatOpenAI requires the langchain-openai package. Please install it with `pip install langchain-openai`
```

`chain_label` 与 `chain_again` 都是 `shipping_delay`。`prompt_human` 是物流句全文，说明模板把客户话放进了 `HumanMessage`。后面两对是上面说的两个异常：类型和消息都在这几行里。`init_message` 里的反引号来自异常文本本身。

## 走到哪了

```mermaid
flowchart LR
  A["✓ 客户三句话"] --> B["分类<br/>先关键词"]
  B -.-> C["✓ 链 · 辅线"]
  B --> D["查单工具"]
  D --> E["直线图<br/>classify → lookup → draft"]
  E --> F["条件边分流"]
  F --> G["检查点 / 线程"]
  G --> H["interrupt 开单"]
  H --> I["三条路径验收"]
```

*图 2-1　链已经跑通。关键词分类还在直线图那一章。*

### 本章自查

把 `chain_label` 读成「模型已经认识物流延误」之前，先看 `chain_again`。输入换了，标签没换。下一章用另一个假模型去查订单 `OD-2049`，最终那句中文同样写在脚本里。
