# LoopForge demo：运维检查

两条可导入的流程，图的形状一样：澄清 → 方案 → 规格确认 → 实现 → 评审 → 测试 → 人工验收 → 合并请求 → 交付。

| 文件 | 谁执行思考 | 本书编写环境 |
| --- | --- | --- |
| [workflow.script.json](workflow.script.json) + [agents.script.json](agents.script.json) | 没有模型。澄清、方案、实现、评审、测试、合并请求、交付都是 `script`。两道门是 `approval` | 2026-12-10，镜像 `ghcr.io/tencent/loopforge:0.4.5`，跑通。运行 `run-1796903229187441034`，状态 `succeeded`，沙箱 `generic-docker`，执行位置是平台容器，不是自托管 runner |
| [workflow.claude-code.json](workflow.claude-code.json) + [agents.claude-code.json](agents.claude-code.json) | 真模型主路径。四个思考步骤是 `agent`。JSON 里的 `executorId` 是 `claude`。源码里的种类是 `claude-code`，二进制是 `claude`。测试、合并请求、交付仍是脚本 | **还没有实跑。** 作者计划用 Claude Code CLI，底层是火山方舟上的 DeepSeek。密钥和 Base URL 只放在个人配置里 |
| [workflow.codex.json](workflow.codex.json) + [agents.codex.json](agents.codex.json) | 可选替代。`executorId` 是 `codex`。节点形状与 Claude Code 版相同 | 未实跑。第 8 章的超时是早前另一次 Codex 登录故障，不是这一版的记录 |

`PUT /api/agents` 拒绝 `executorId=mock`，返回 `不支持的 CLI：mock`。runner 会把自己内置的 mock 报成在线，但目录接口不让角色选用它。所以无密钥的复跑用脚本版，不用 mock。

`executorId` 对的是内置目录的 id，不是种类字符串。Claude Code 的 id 是 `claude`，种类是 `claude-code`。写成 `claude-code` 会得到「不支持的 CLI」。Codex 的 id 与种类都是 `codex`。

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

## 导入到已有实例，并用 Claude Code 跑

主路径是 Claude Code CLI。底层模型由个人配置里的 Base URL 决定。作者用的是火山方舟上的 DeepSeek。本书不写那把密钥，也不写方舟地址。

1. 平台已经能打开。执行机器上的 `claude` 在 PATH 里。`GET /api/runners?mine=1` 里这台机器 `status` 为 `online`，并且运行时包含 `claude-code`。
2. 在 LoopForge 个人配置里填写 Claude Code 的 Key 和 Base URL。保存后源码会二选一：普通密钥进 `ANTHROPIC_API_KEY`，以 `Bearer ` 开头的值进 `ANTHROPIC_AUTH_TOKEN`，并清空 `CLAUDE_CODE_OAUTH_TOKEN`。`ANTHROPIC_BASE_URL` 用你填的地址；空着才落到 `https://api.anthropic.com`。主机名恰好是 `api.deepseek.com` 时，还会设置 `ENABLE_TOOL_SEARCH=false` 和 `CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS=1`。火山方舟的主机名如果不是这个，这两项不会自动加上。以 `internal/runtime/claude_endpoint.go` 为准。
3. 沙箱用执行机器上的 `native`。darwin 解析为 `seatbelt`。Claude Code 的沙箱要求 `PrivateHome`。`CLAUDE_CONFIG_DIR` 指到工作区私有目录下的 `.claude`，不是把进程直接放在用户的 `~/.claude` 上。个人密钥走环境变量，不读取那份登录文件。
4. 本机登录是另一条路：执行机器的认证方式切到本机登录，且没有走上面的个人密钥时，runner 从本账户的 `CLAUDE_CONFIG_DIR` 或 `~/.claude` 读取 `.credentials.json`，复制进私有目录，跑完删掉副本。进程环境里若已有 `CLAUDE_CODE_OAUTH_TOKEN`，就用这个令牌、不复制文件。这条续期打到 `platform.claude.com`，对不上火山方舟。真模型实跑用第 2 步的个人配置，不用这条 OAuth。
5. 记下 runner id 和沙箱 id。

```bash
export LOOPFORGE_URL=https://loopforge.example.com
export LOOPFORGE_USER=linzhou
export LOOPFORGE_PASSWORD='自己的密码'
export LOOPFORGE_PROJECT=starsail
export LOOPFORGE_RUNNER='runner-你的机器'
export LOOPFORGE_SANDBOX='你的 native 沙箱 id'
python3 import_demo.py --variant claude-code --dispatch
```

不要加 `--approve`。流程会停在规格确认。人在「待我确认」里看 `proposal` 和 `design`，通过之后 Claude Code 才实现。测试脚本只检查 `opscheck.health.ready()`。人工验收通过后，合并请求脚本在工作区做一次本地 `git commit`，不推远端。交付脚本默认干跑。

可选替代把最后一行换成 `--variant codex`。Codex 用个人配置里的 Codex Key，或执行机器上的本机登录。第 8 章那次超时属于本机登录访问 `chatgpt.com`，不是 Claude Code 这条路径。

手工导入时，把 JSON 里的 `projectId` 改成你的项目，把 `sandboxProfileId` 从 `REPLACE_WITH_NATIVE_SANDBOX` 改成真实沙箱，给每个 `type=agent` 的节点加上 `executionRunnerId`，然后：

```bash
# 先 PUT 角色，再 PUT 流程（status 保持 draft），再发布
POST /api/workflows/ops-mcp-delivery/publish
```

设计器没有单独的「导入文件」按钮时，以这几个 HTTP 调用为准。已存在同 id 的流程时，`import_demo.py` 会带上当前 `revision` 再保存。

## 真模型实跑记在哪里

示例项目要单独放进 `ybak/loopforge-book-demo`（仓库尚未创建）时：

```bash
sh export_book_demo.sh /path/to/loopforge-book-demo
```

只复制 `ops-check` 的包、测试和说明。流程文件仍以本目录为准。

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
