---
chapter: 6
title: 检查点
source: 原创（依据 books/langchain/demo/xiaofan_graph/checkpoint.py；langgraph 1.2.24）
---

# 第 6 章 检查点

> 本章导读：开单前要停住的话，进程一退出，停在一半的状态不能一起消失。检查点按线程号把图的值留下来。这一章先不碰工单，只用一张计数图：一次 `invoke` 给 `n` 加一。同一进程里从 0 加到 1，再加到 2。SQLite 把 1 写进临时文件，第二个进程读回来，再加一得到 2。读完本章，你能说明线程号放在哪、空的 `next` 表示什么，以及为什么历史有 6 条。

## 6.1 线程号在 config 里

计数图是 `START` → `increment` → `END`，没有环。这和第 5 章不同：第 5 章在一次 `invoke` 里加到 3，用来看递归上限。这里一次调用只加一，两次调用得到 2，是因为调用了两次。源码在 [demo/xiaofan_graph/checkpoint.py](../demo/xiaofan_graph/checkpoint.py)。

```python
config = {"configurable": {"thread_id": "xiaofan-OD-2049"}}
graph = build_counter(InMemorySaver())
first = graph.invoke({"n": 0}, config)
second = graph.invoke({"n": first["n"]}, config)
```

`thread_id` 在 `configurable` 下面，不在状态里。第一个参数是输入，第二个参数才是 `config`。教学线程带上订单号，是为了日志里能对上 `OD-2049`。同一订单在生产里可以有两段对话，线程号应该对应会话。本章的状态类型里没有 `thread_id` 这个键。

`InMemorySaver` 和 `MemorySaver` 是同一个类，`saver_is_same_class` 为 `True`。两个名字，一个类。两次 `InMemorySaver()` 仍是两个对象，线程不共享。内存这段没有 `interrupt`，第一次已经走到终点。第二次传入的是返回值里的 `n`，不是 `Command`。同一进程里，返回值就够用。

## 6.2 两次调用留下 6 条快照

`get_state_history` 交回来的是一叠快照，从新到旧。`run_all.py` 只打印长度：`memory_history_len 6`。2026-11-27 对同一张内存计数图看过这 6 条，顺序如下。

| 从新到旧 | step | next | n | source | 对应哪一步 |
| --- | --- | --- | --- | --- | --- |
| 1 | 4 | `()` | 2 | `loop` | 第二次调用结束 |
| 2 | 3 | `('increment',)` | 1 | `loop` | 第二次即将进入 `increment` |
| 3 | 2 | `('__start__',)` | 1 | `input` | 第二次的输入 |
| 4 | 1 | `()` | 1 | `loop` | 第一次调用结束 |
| 5 | 0 | `('increment',)` | 0 | `loop` | 第一次即将进入 `increment` |
| 6 | -1 | `('__start__',)` | `None` | `input` | 第一次的输入，这一条上的 `n` 还不是整数 |

最新一条是终点，`n` 为 2。最旧一条的 `n` 是 `None`，不要拿它去对第一次 `invoke` 的返回值。返回值对应 `step` 1：`n` 为 1，`next` 为空。

空的 `next` 表示图已经走到终点，`END` 不是还要执行的节点。`next` 为 `('increment',)` 表示快照停在「即将执行」的边界上。普通的 `invoke` 会把节点跑完，你在历史里看见它，是因为每一步都留了快照。等人停住是下一章的 `interrupt`。

## 6.3 另一个进程只能去文件里读

`SqliteSaver.from_conn_string` 在这段代码里用作上下文管理器。父进程在 `with` 块里对临时文件 `xiaofan.sqlite` 调用一次 `{"n": 0}`，离开 `with` 之后才拉起子进程。返回值没有保存。子进程用同一个线程号 `get_state`，读到 `n` 为 1，`next` 拼不出节点名，再用这个 1 调用一次，得到 2。

```python
proc = subprocess.run(
    [sys.executable, "-m", "xiaofan_graph.checkpoint", "--resume", path],
    check=True,
    capture_output=True,
    text=True,
    cwd=str(demo_root),
    env=env,
)
```

内存保存器活在父进程里，子进程拿不到。SQLite 文件活在 `TemporaryDirectory` 里，`main` 结束目录就删掉。两条都说明检查点可以跨过一次调用；它们都还不是一台会重启的生产库。耐久数据库这一本没有启动，见书首那张表。

内存路径的第二次结果是 2，SQLite 重开时读到的是 1。线程号字符串相同，保存器不同，所以不会互相覆盖。父进程对 SQLite 只调用了一次。

## 6.4 你应该看到

`sqlite_reopen_next` 那一行键名后面有一个空格，没有节点名。

```text
## xiaofan_graph.checkpoint
saver_is_same_class True
memory_first 1
memory_second 2
memory_history_len 6
sqlite_reopen_n 1
sqlite_reopen_next 
sqlite_second_step 2
```

`memory_first` 是 1，`memory_second` 是 2。`sqlite_reopen_n` 是 1，`sqlite_second_step` 是 2。6.2 的六行明细不在 `run_all.py` 的打印里，复跑时对得上的是这个长度，以及上面这一段。

## 走到哪了

```mermaid
flowchart LR
  A["✓ 客户三句话"] --> B["✓ 分类<br/>先关键词"]
  B -.-> C["✓ 链 · 辅线"]
  B --> D["✓ 查单工具"]
  D --> E["✓ 直线图<br/>classify → lookup → draft"]
  E --> F["✓ 条件边分流"]
  F --> G["✓ 检查点 / 线程"]
  G --> H["interrupt 开单"]
  H --> I["三条路径验收"]
```

*图 6-1　线程和检查点已经能续上一次加一。下一章把同一套线程用在开单前的暂停上。*

### 本章自查

第二个进程为什么读到 1 而不是 2？因为文件里只有父进程那一次从 0 到 1，内存里加到 2 的那个保存器并没有交给子进程。下一章的暂停和恢复发生在同一次进程，用 `InMemorySaver` 就够。
