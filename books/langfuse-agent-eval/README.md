# Langfuse：Agent 测评实战

> 状态：中文成稿。源自 30 分钟交互课程，补齐售后 Agent 架构、测评方法论与 Langfuse 实操。实测基线为 Langfuse v4.76.0、Python SDK 5.2.0、自托管环境与智谱 GLM-5.3-Flash。

## 定位

这是 [《Langfuse：LLM 可观测与评估》](../langfuse/README.md) 的独立实战伴读。用一个有工具调用的售后 Agent，把业务契约、评估指标、实验、Trace、Prompt 版本、回归门禁和线上式回放放到同一条证据链。凡是历史读数、正式彩排和教学推演，本书在正文分别标明。

## 目标读者

- 测试与质量工程师：建立数据集、工具轨迹期望和版本回归流程。
- Agent 开发者：排查低分来自工具选择、入参、生成还是评估标准。
- 运维与运营人员：读懂门禁、灰度证据与人工审核回流。

## 目录

| 篇章 | 读完能做什么 |
|---|---|
| [第 1 章 售后 Agent 的工作方式](chapters/01-after-sales-agent.md) | 把提问、工具、证据和回答串起来 |
| [第 2 章 设计一套 Agent 测评方法](chapters/02-evaluation-method.md) | 按业务风险设计闭环与可比性检查 |
| [第 3 章 把测评证据放进 Langfuse](chapters/03-langfuse-observability.md) | 找到四个界面入口，区分版本和标签 |
| [第 4 章 建立数据集和评分尺子](chapters/04-datasets-and-metrics.md) | 写期望、手算指标并选取复核方式 |
| [第 5 章 跑基线实验并读分层结果](chapters/05-baseline-experiments.md) | 读 Summary 和单条 Scores，留档口径 |
| [第 6 章 从退款评分追到根因](chapters/06-refund-root-cause.md) | 用同一条真实 Trace 查工具出参、回答、期望 |
| [第 7 章 修复后用回归门禁守住旧能力](chapters/07-regression-gate.md) | 识别指标假阴性，定位门禁误判与真实回退 |
| [第 8 章 用新流量做灰度决策与回流](chapters/08-canary-reflux.md) | 核对配对证据，判断发布，审核回流 |

## 阅读与素材

先读第 1–2 章理解对象与方法，再顺序读第 3–8 章。只想体验完整取证，可先看第 6 章，再读第 7–8 章。截图均来自真实自托管演示实例，流程图用于解释机制，本书不依赖本地模型调用也能读完。想要部署和 SDK 基础请先读原 Langfuse 书。

演示采用专属数据集 `after-sales-qa-demo` 与 Prompt `after-sales-agent-demo`。正文涉及的订单、政策和人工升级均为演示数据和行为。现场笔记中提到的原脚本位于本地演示目录，书籍仓库交付的是章节、截图及可照做的阅读练习。
