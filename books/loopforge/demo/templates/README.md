# 三套流程模板

| 文件 | 场景 | 是否在 0.4.5 上导入过 |
| --- | --- | --- |
| [sdd-delivery.json](sdd-delivery.json) | 新能力，先写规格再实现 | 形状与已跑通的 [workflow.script.json](../workflow.script.json) 相同。换了 id |
| [bugfix.json](bugfix.json) | 已有缺陷，先记复现日志再修 | 没有 |
| [ops-backend.json](ops-backend.json) | 只读运维检查，没有长设计门 | 没有 |

真模型主路径不要直接发布这些脚本版思考步骤。把需要写文档和代码的节点改成 agent，角色用 `agents.claude-code.json`。说明在第 4 章。

主界面不渲染 mermaid。模板差异以第 4 章的表为准。
