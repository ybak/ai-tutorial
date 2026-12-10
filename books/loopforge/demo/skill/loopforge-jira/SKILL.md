# loopforge-jira

示例技能，不是 LoopForge 内置对象，也不会连接真实的 Jira。

三个脚本：

| 脚本 | 作用 |
| --- | --- |
| `scripts/brief.sh` | 打印需求摘要。不写外部系统。 |
| `scripts/dor.sh` | 打印一份就绪检查。不写外部系统。 |
| `scripts/ship.sh` | 模拟按节点事件回写。默认干跑。 |

`ship.sh` 的开关：

- 环境变量 `JIRA_WRITEBACK_DRY_RUN` 默认不是 `0`，脚本只打印，不表示已经写入。
- 即便有人在命令前加上 `JIRA_WRITEBACK_DRY_RUN=0`，只要工作区里没有 `ALLOW_WRITEBACK` 文件，脚本仍拒绝并退出非零。
- 这是为了说明：安全开关不能只靠 Agent 能改写的环境变量。
- `scripts/regress.sh` 在临时目录里跑三条：默认干跑、只改环境变量被拒绝、放下 `ALLOW_WRITEBACK` 后示例仍打印 `mode=dry-run`。它不访问网络。

状态词只出现在打印文本里，对应作者案例里的映射，不是平台字段：`start` 开发中，`handoff` 测试中，`deliver` 产品/UI 验收中，`merged` 验证通过待发版。`merged` 必须显式传入。
