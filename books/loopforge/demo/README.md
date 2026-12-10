# LoopForge demo：运维检查

两条可导入的流程，图的形状一样：澄清 → 方案 → 规格确认 → 实现 → 评审 → 测试 → 人工验收 → 合并请求 → 交付。

| 文件 | 谁执行思考 | 本书编写环境 |
| --- | --- | --- |
| [workflow.script.json](workflow.script.json) + [agents.script.json](agents.script.json) | 没有模型。澄清、方案、实现、评审、测试、合并请求、交付都是 `script`。两道门是 `approval` | 2026-12-10，镜像 `ghcr.io/tencent/loopforge:0.4.5`，跑通。运行 `run-1796903229187441034`，状态 `succeeded`，沙箱 `generic-docker`，执行位置是平台容器，不是自托管 runner |
| [workflow.codex.json](workflow.codex.json) + [agents.codex.json](agents.codex.json) | `clarify` / `design` / `implement` / `review` 是 `agent`，角色 `executorId` 为 `codex`。测试、合并请求、交付仍是脚本。两道门仍是人 | **还没有真模型实跑。** 结果留在书的「真模型实跑」小节，拿到记录后再补 |

`PUT /api/agents` 拒绝 `executorId=mock`，返回 `不支持的 CLI：mock`。runner 会把自己内置的 mock 报成在线，但目录接口不让角色选用它。所以无密钥的复跑用脚本版，不用 mock。

示例仓库在 [ops-check/](ops-check/README.md)。技能在 [skill/loopforge-jira/](skill/loopforge-jira/SKILL.md)。技能不连接真实 Jira。

## 无密钥复跑

先按 LoopForge 仓库的 `./start.sh` 把平台跑起来。第一个注册账号会成为管理员。

```bash
export LOOPFORGE_URL=http://127.0.0.1:8090
export LOOPFORGE_USER=linzhou
export LOOPFORGE_PASSWORD='自己的密码'
python3 import_demo.py --variant script --dispatch --approve
```

脚本会注册或登录、建项目 `starsail`、上传技能、写入五个角色、发布流程、创建需求并派发。`--approve` 会在 `spec-gate` 和 `accept` 等待时调用 `POST /api/runs/:id/approve`。不要把密码写进仓库。

平台镜像里的界面如果是英文，右上角切到「中」。

## 导入到已有实例，并用这台 Mac 上的 Codex 跑

1. 平台已经能打开。Mac 上的 runner 已用页面上的安装命令连上，并且本机 `codex` 已登录。`GET /api/runners?mine=1` 能看到它，`status` 为 `online`。
2. 在这台 Mac 上准备一个 `driver` 为 `native` 的沙箱。darwin 上会解析成 `seatbelt`。不要用平台容器里的 `generic-docker`：那个容器里没有你 Mac 上的 Codex 登录。
3. 记下 runner id 和沙箱 id。

```bash
export LOOPFORGE_URL=https://loopforge.example.com
export LOOPFORGE_USER=linzhou
export LOOPFORGE_PASSWORD='自己的密码'
export LOOPFORGE_PROJECT=starsail
export LOOPFORGE_RUNNER='runner-你的机器'
export LOOPFORGE_SANDBOX='你的 native 沙箱 id'
python3 import_demo.py --variant codex --dispatch
```

不要加 `--approve`。流程会停在规格确认。人在「待我确认」里看 `proposal` 和 `design`，通过之后 Codex 才实现。测试脚本只检查 `opscheck.health.ready()`。人工验收通过后，合并请求脚本在工作区做一次本地 `git commit`，不推远端。交付脚本默认干跑，工作区里没有 `ALLOW_WRITEBACK` 时，即使命令前加了 `JIRA_WRITEBACK_DRY_RUN=0` 也会拒绝。

手工导入时，把 JSON 里的 `projectId` 改成你的项目，把 `sandboxProfileId` 从 `REPLACE_WITH_NATIVE_SANDBOX` 改成真实沙箱，给每个 `type=agent` 的节点加上 `executionRunnerId`，然后：

```bash
# 先 PUT 角色，再 PUT 流程（status 保持 draft），再发布
POST /api/workflows/ops-mcp-delivery/publish
```

设计器没有单独的「导入文件」按钮时，以这几个 HTTP 调用为准。已存在同 id 的流程时，`import_demo.py` 会带上当前 `revision` 再保存。

## 真模型实跑记在哪里

跑完后把这些记下来，补进书里预留的那一节，不要改脚本版已经核对过的运行号：

| 要记的 | 例子 |
| --- | --- |
| 平台版本 | 镜像标签或 `GET /api/health` 旁的关于页版本 |
| runner | id、版本、`os` |
| 沙箱 | id 和解析后的驱动（`seatbelt` 或 `bwrap`） |
| 运行 | `run-...`、最终 `status`、哪两个审批是谁点的 |
| 模型有没有写出文件 | `opscheck/health.py` 是否存在，测试节点是否成功 |
| 失败原文 | 节点 `error` 字段，不要编 |

账号、令牌、绑定码、真实仓库地址不要写进书。
