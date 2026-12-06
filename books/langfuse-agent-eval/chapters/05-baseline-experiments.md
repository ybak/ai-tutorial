---
chapter: 5
title: 跑基线实验并读分层结果
source: Langfuse 自托管实测与 Agent 测评网页课程
---

# 第 5 章 跑基线实验并读分层结果

> 本章导读：从总分读到单条样本，解释如何选出待查案例，以及为什么需要留存每轮评分口径。

## 5.1 实验的输入与输出

运行一次离线基线时，输入是固定种子、托管 Prompt v1 和四项评估器。任务执行产生回答、工具列表、轮数和 trace ID，评估器产出分数和解释，实验汇总显示整体和分层结果。脚本显式检查完成样本数，避免模型或工具错误使某个条目被漏计。开始比较前确认这 10 条都进了分母。

在 **Experiments** 选带时间戳的 `demo-baseline-v1`。先看 Summary，再向下找对应用户问题的 Scores。

![实验结果实拍：两轮历史 v1 并排，Summary 显示 answer recall 0.90，下方是问题与逐项分数](../assets/images/experiment.png)

*图 5–1　新版 Experiments 的历史基线对照。汇总之后必须读每条的分数及版本；图中是 v1 对 v1 的历史对照。*

## 5.2 读数与候选

| 读数 | 历史基线 |
|---|---:|
| overall answer recall | 0.90 |
| easy answer recall | 0.83 |
| hard answer recall | 1.00 |
| 种子数 | 6 easy + 4 hard |

overall 要按所有条目平均。easy 和 hard 数量不同，所以不能简单平均两个分层均值。筛选候选的最终规则是 answer recall ≤ 0.5，或 tool recall、tool precision 有任一项低于 1.0。低分是候选，业务同学还要对照真实证据查根因。

## 5.3 结果波动与口径变化

实测先跑过一轮更严格的筛选，得到 0 条候选。去掉工具说明中的「用规范书面词」再跑，hard 仍是 1.00，模型往往已把口语改成关键词。这组样本没有支撑预先提出的检索脆弱性假设。后来团队放宽候选筛选，发现 E5、E6 和 H4 三条。从 0 到 3 是规则变化，三轮分层读数没有随之改变。保留规则和实验 ID，再讨论质量。

本书后面的退款例子来自历史实验 `8f2b9bfc5f3e5545`。复跑会产生新实验，生成答案与分数均可能变化。若页面仍处于 legacy UI，只见空态或不完整投影，可切换新版，再以实验与 SDK 回读为准。

## 5.4 把自己的 Agent 接到实验

下面是实测调用的结构节选。先在项目内实现 `task`，并准备第 4 章的评估器。示例的 `eligible_items` 已过滤待审核在线样本。

```python
from langfuse import get_client

lf = get_client()
result = lf.run_experiment(
    data=eligible_items,
    name="demo-baseline-v1",
    description="售后 Agent 基线，使用托管 Prompt v1",
    task=task,
    evaluators=make_evaluators(),
)
print(result.format())
lf.flush()
```

task 的入口接收 `item`。从中取 `input`、`expected_output` 与 `metadata`，指定托管 Prompt v1 发请求，返回形如 `{"answer": "...", "tools": ["search_knowledge"], "steps": 2}` 的输出。评估器接收输入、输出和元数据。一个评估器计算一个指标，返回 `Evaluation(name="answer_recall", value=0.5, comment="命中 1/2;缺:转人工")` 这样的结构。先用两条样本核对记录，再扩到十条，否则配置出错时较难辨别漏分还是答错。

跑完后用表格逐条存下输入、分层、分值、说明和 trace ID。用已回收的有效行数与应跑样本数比对，再计算均值和门禁阈值。不要用均值表的截图代替逐条证据。

### 本章练习

如果 overall 一样，但 easy 下跌、hard 上涨，能说新版本达标吗？先查门禁是否给 easy 单设红线。按本书口径，easy 真实回退不能被 hard 的涨幅抵消。
