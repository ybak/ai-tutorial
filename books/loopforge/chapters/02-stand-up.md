---
chapter: 2
title: 把平台和执行器立起来
source: README.zh-CN.md；docs/deployment.md；deploy/bind-cli.sh（核对提交 d648d89，2026-12-10）
---

# 第 2 章 把平台和执行器立起来

> 本章导读：`PROJ-123` 还没到画节点的时候。林舟要先有一个听在 `8090` 的平台、一个管理员账号，以及一台已经登录 Codex 的 macOS 执行机器。体验项目里的脚本加审批用来确认人工关口真的会停。读完本章，你能选定「平台用 Compose、任务跑在自托管 runner 的 native 沙箱上」，并说出为什么这台 Mac 的登录态不能被默认 Docker 沙箱继承。

```mermaid
flowchart LR
  A["检查 Docker<br/>2.1"] --> B["./start.sh<br/>2.2"]
  B --> C["第一个账号<br/>2.4"]
  C --> D["体验 LOOP 停住<br/>2.6"]
  D --> E{"Codex 在哪登录？"}
  E -->|本机| F["runner --service<br/>2.8"]
  E -->|只有 API Key| G["默认 Docker 沙箱<br/>2.7"]
  F --> H["机器在线<br/>可领任务"]
  G --> H
```

*本章操作流程图*

## 你什么时候需要它

| 处境 | 选择 |
| --- | --- |
| 还没有任何 LoopForge 进程 | 按 2.1 到 2.4 做一遍 Compose 安装。不要跳去编译 Go |
| 平台已经在跑，只想确认审批会停 | 只做 2.6 的体验 LOOP。它不需要模型 Key，也不需要 `PROJ-123` 的仓库 |
| 真模型用 Claude Code，Key 和 Base URL 在个人配置里，二进制在 Mac 上 | 走 2.8，把那台 Mac 接成执行机器，沙箱用 `native`。这是待补实跑的路径 |
| 可选：Codex 用 ChatGPT 账号登录，没有单独的 API Key | 同样走 2.8。超时案例的根因（访问 `chatgpt.com`）在第 8 章，只属于这条登录 |

和第 1 章的名词接上：这里说的执行机器是 runner，不是沙箱驱动。沙箱驱动下一步才写成 `native`。本章结束时，平台能打开，体验流程能停在人工关口，执行机器的安装命令已经从页面复制下来。九个节点还没保存。

## 概述

**业务上推荐先跑通零模型的体验 LOOP，再接 Codex。** 顺序反了的话，你分不清是审批引擎坏了，还是模型登录坏了。`PROJ-123` 的 review 节点后来超时，正是因为这两层叠在一起才难查。本章把它们拆开。

安装事实以 2026-12-10 的 `README.zh-CN.md` 和 `docs/deployment.md` 为准。`deploy/bind-cli.sh` 开头的注释仍把页面写成「个人 → 执行器」，部署指南写的是 Execution machines（执行机器）。按钮文案以你打开的那一版界面为准，命令行标志以脚本里的 `case` 为准，两边不要合成一个没出现过的标志。

本章命令都标了「未在编写环境执行」。编写环境没有 Docker，也没有 macOS。不要把下面的输出当成实测日志。

## 2.1 动手之前机器上要有什么

README 写明：先准备 Git 并克隆仓库。安装脚本检查 Docker、Compose、Python 3 和 curl，确认后可以补装缺少的组件。Linux 上 Python 和 curl 走 apt、dnf 或 yum。Compose 插件支持 x86_64 和 arm64，并校验官方发行文件的 SHA-256。macOS 需要能运行的 Python 3 和 Docker Desktop，缺少的组件可以通过 Homebrew 补。脚本允许普通用户运行，需要时通过 Docker 组或 sudo 操作 Docker。

| 检查 | 过关的样子 | 不过关时 |
| --- | --- | --- |
| Git | `git clone` 能创建目录 | 先装 Git。本书不写发行版的包名，避免和脚本的补装逻辑重复 |
| Docker | 引擎在跑，当前用户能访问套接字 | 没有 Docker 就不要执行 `./start.sh` |
| Compose | `docker compose version` 有输出 | 脚本可以补插件。补装需要外网 |
| Python 3 | `python3` 能启动 | 脚本在 Linux 上按包管理器补，在 macOS 上可走 Homebrew |
| 外网 | 能拉 GHCR，或你已经有离线镜像包 | 见 2.3 |
| 磁盘 | 镜像、MySQL 数据、工作区都在数据目录 | `LOOPFORGE_DATA_DIR` 默认 `./.data`，由 `scripts/configure.sh` 写入 `.env` |

`LOOPFORGE_YES=1` 用来接受安装过程中的确认提示。不要在没看清脚本要装什么的机器上导出这个变量。星帆的构建机如果只允许白名单软件，人要在旁边看它准备装哪些包。

## 2.2 三条命令，以及它们其实在拉镜像

```bash
git clone https://github.com/Tencent/LoopForge.git
cd LoopForge
./start.sh
```

`./start.sh` 直接拉取 `compose.yaml` 中钉住的 GHCR 发布镜像，不在本地构建。`bash scripts/install.sh` 效果相同。安装会创建 MySQL 和平台服务，生成配置与会话密钥，并导入内置沙箱、通用 LOOP 和体验项目。宿主机不需要先装 Go 或 Node.js。模型 API Key 和 GitHub 授权在启动之后由用户配置。

管理进程用这些子命令，来自 README，不要自造 `./start.sh status`：

```bash
./start.sh logs
./start.sh stop
./start.sh restart
./start.sh pull
```

需要从源码构建时用 `./start.sh dev`。参与 LoopForge 本身的开发时，文档写的是 `bash scripts/dev.sh`，并要求 Go 1.26.11 或更高。`go.mod` 的 go 行就是 `1.26.11`。`PROJ-123` 不走这条路。林舟交付的是运维 MCP，不是 LoopForge 的补丁。

国内拉取 `ghcr.io` 经常中断。`./start.sh` 和 `./start.sh pull` 会并行探测 `ghcr.io` 与 `ghcr.nju.edu.cn`。只有先从 `ghcr.io` 拿到 manifest 摘要，且南京返回同一摘要时，才按这个摘要拉取，并改回 `compose.yaml` 里的原名。README 写明这表示信任该主机，因为下载结果会被标成官方镜像名。拿不到官方摘要、摘要不一致，或拉取失败时，仍走 `ghcr.io`。

```bash
./start.sh
MIRROR=ghcr.io ./start.sh
MIRROR=ghcr.nju.edu.cn ./start.sh pull
```

`MIRROR` 不写入 `.env`。发布说明里有 digest。核对命令是：

```bash
docker image inspect --format '{{index .RepoDigests 0}}' ghcr.io/tencent/loopforge:<pin>
```

`@` 后面的摘要应和发布说明一致。`<pin>` 换成 `compose.yaml` 里写死的标签，不要猜 `latest`。Docker 引擎里的 `registry-mirrors`（包括 `https://docker.nju.edu.cn`）只加速 Docker Hub，不能填进 `MIRROR`。

在线安装和升级会在启动前预拉已启用的浏览器镜像。带 `ghcr.io` 标签的侧车也使用 `MIRROR`，拉取后在本地保留配置所用的镜像名。

## 2.3 离线机器不要假装镜像源能用

离线主机的路径在 README 里是两步，部署指南把前提写得更死：目标机要先有 Docker、Compose 和 Python 3。

在能上网的机器上：

```bash
./start.sh export-images loopforge-images.tar
```

把镜像包和发布源码（含 Compose、安装脚本、migrations）拷到目标机，然后：

```bash
./start.sh load-images loopforge-images.tar
LOOPFORGE_OFFLINE=1 ./start.sh
```

安装会生成这台主机自己的凭据，不会把源机器的 `.env` 密钥带过去。`LOOPFORGE_OFFLINE=1` 会写入 `.env`。升级时重复导出和加载，更新目标检出和镜像覆盖，执行该版本要求的手工 SQL，再 `./start.sh pull`。设成 `0` 恢复在线。私有仓库用 `LOOPFORGE_IMAGE`、`LOOPFORGE_MYSQL_IMAGE`、`AGENTFLOW_BROWSER_IMAGE` 指向已经镜像好的标签。没有浏览器镜像的旧版本要单独构建侧车，或设 `AGENTFLOW_BROWSER=off`。

星帆若把平台放在不能访问 GHCR 的网段，走这条路径。不要把南京镜像源写进一个完全离线的机房，探测本身就出不去。

## 2.4 第一个账号，以及之后谁还能注册

打开安装脚本打印的地址。服务默认监听 `0.0.0.0:8090`。在云主机上，脚本会尝试从腾讯云、阿里云、AWS、GCP、Azure 的元数据服务读公网 IP 并打印。NAT 后面的公网 IP 要自己看。`LOOPFORGE_PUBLIC_URL` 只改变打印出来的地址，不改变监听。

只给操作者用、机器能 SSH 时，部署指南的做法是绑定环回并做端口转发：

```bash
# 平台所在机器的 .env
# LOOPFORGE_BIND=127.0.0.1
```

```bash
ssh -N -L 8090:127.0.0.1:8090 user@server
```

然后在操作者自己的浏览器打开 `http://127.0.0.1:8090`。团队走局域网或 VPN 时，用安装脚本打印的局域网地址，并在平台管理里把外部地址设成同一个地址，好让机器人和 runner 链回来。对公网要配 HTTPS 入口。反向代理要转发 WebSocket 和流式请求。HTTPS 终结在代理上时设 `AGENTFLOW_SECURE_COOKIES=true`。`AGENTFLOW_SESSION_SECRET` 在多个 API 实例和重启之间保持不变。浏览器会话是签名过的 HttpOnly、SameSite cookie，七天过期。

密码安装上，如果还没有密码账号、也没有配置管理员，第一个浏览器账号成为平台管理员。已经设置 `AGENTFLOW_PLATFORM_ADMINS` 时，浏览器不再提供这次初始化，名单里的登录名也不能自助注册，要用下面的命令建账号。

自助注册由 `AGENTFLOW_ALLOW_SIGNUP` 控制，默认是开的。部署指南写明：注册用户可以在你的 worker 上创建需求并运行 LOOP，所以任何能从不可信网络访问的安装都要把这个值设成 `false`，改为显式发账号。

没有浏览器时，导出 `.env` 再跑账号命令。密码从标准输入读，不放在命令行参数里：

```bash
set -a; source .env; set +a
read -r -s -p 'Password: ' account_password; echo
printf '%s\n' "$account_password" | go run ./cmd/loopforge-account -user linzhou
unset account_password
```

`-admin` 只在授予平台管理时加上。再跑一次会轮换这个账号的密码。`-disable` 和 `-enable` 只改能否登录，不读密码。停用后，浏览器会话和 API token 立即失效。数据不删，启用后密码账号仍用原来的密码。管理员不能停用自己，也不能停用最后一个还能登录的管理员。界面路径是平台管理、成员账号。GitHub 或网关登录的账号不能在这个页面被设密码。

案例里的登录名用 `linzhou`，对应虚构的林舟。不要把真实工号写进 `-user`。

身份头登录是另一条路：`AGENTFLOW_TRUST_IDENTITY_HEADERS=true` 默认关闭。打开之后，API 只接受来自环回对端的 `Staffname` 或 `x-staff-name`，并且要能判断请求来自网关。生产上应设置 `AGENTFLOW_IDENTITY_HEADER_SECRET`，让网关放在 `X-AgentFlow-Gateway-Secret` 里，并且网关必须覆盖而不是转发客户端送来的 `Staffname`、`Staffid`、`x-staff-name` 和这个密钥头。没有密钥时，带了 `X-Forwarded-For`、`Forwarded` 或 `X-Real-IP` 的请求会被当成转发而来，身份头被忽略。部署指南同时警告：同机代理如果只是 `proxy_pass`、没有加上那些转发头，以及宿主机上的其他进程，仍可能冒充任意用户。星帆的反向代理若没评审过这一点，不要打开头登录。`PROJ-123` 用密码账号就够了。

SSO 要同时有 `AGENTFLOW_SSO_APP_TOKEN` 和 `AGENTFLOW_SSO_LOGIN_URL` 才算配置了。本书不配置 SSO。

## 2.5 这套安装信任谁

部署指南的原话可以收成三条，违反任一条就先不要导入 `ops-mcp` 仓库。

| 事实 | 对星帆的含义 |
| --- | --- |
| 已登录用户可以列出全部项目、需求和运行 | 不能把客户或外包的账号放进同一个实例来「隔离」 |
| 项目设置和仓库只有项目拥有者或平台管理员能改 | 成员和维护者的差别在凭据上更明显，第 5 章 |
| 个人凭据只有本人能改 | Codex 的 Key 或本机登录不在项目凭据里 |
| Compose 把宿主机 Docker 套接字挂进平台容器 | 能跑 LOOP 的人就能在这台宿主机上起容器。只给信任的人账号 |
| 仓库自己的 `AGENTS.md`、`CLAUDE.md`、`.mcp.json` 会在沙箱里生效 | 只绑定信任的仓库。`ops-mcp` 是自己的仓库，仍要评审里面的钩子 |

文档还写：没有不隔离的沙箱类型，`AGENTFLOW_LOCAL_SANDBOX` 这个设置已经不存在。只有平台管理员能把仓库指到宿主机上的源码路径。即便如此，Docker 套接字等同于宿主机上的 root。不需要套接字时，从 `compose.yaml` 去掉 `docker.sock` 卷，再把 LOOP 交给一台单独的、有 Docker 的 worker 或执行机器。欢迎用的体验 LOOP 现在跑在 `generic-docker` 里，去掉套接字之后它也要有别的执行位置。

默认沙箱 `generic-docker` 即使没导入目录 SQL 也会以内存回退的形式存在，不能删除。已保存的同名配置优先，包括它的驱动和环境变量。LOOP 没有选择沙箱时就用它。Compose 里它复用平台镜像，不把 Docker 套接字再挂进任务容器。自定义 Dockerfile 仍会单独构建。

这些句子决定了案例的拓扑：平台可以在一台 Linux 上用 Compose 跑，Codex 的登录留在 Mac 的 runner 上。不要为了省一台机器，把 ChatGPT 登录塞进 Linux 容器里。第 8 章的超时就是这条登录路径上的网络问题。

## 2.6 体验 LOOP：先看见它停下来

新注册的账号会自动加入体验项目。README 的步骤是：

1. 切换到体验项目，打开流程模板，进入「平台验收 · 脚本与审批」。
2. 点击运行流程。脚本生成一份报告，然后停在审批节点。
3. 在「待我确认」或运行详情里通过，看流程继续并留下最终产物。

这一步不需要 API Key，不需要 GitHub，不需要 `PROJ-123`。它证明三件事：数据库在、调度在、人工关口会把运行停住。若这一步不停、直接成功或直接失败，先看 `./start.sh logs`，不要开始配 Codex。

通过之后，运行详情里应能看到脚本节点已经成功、审批节点已经成功。界面上的三种操作，README 的图注写成：确认通过并继续下游、补充信息重跑当前节点、退回上游。体验流程未必配置了退回目标。`ops-mcp-delivery` 会配置，那是第 4 章的事。

首页的「快速接入」会带你配置模型凭据、绑定仓库并选择默认 LOOP。案例先不要在这里绑定 GitHub。README 说 GitHub 可选：所有内置通用 LOOP 都可以不绑仓库运行。产品方案交付文档，前后端新项目在任务工作区交付源码。缺陷修复仍要待修代码和复现材料。要改已有仓库或提交合并请求时再绑定。`ops-mcp` 是已有仓库，所以最终要绑，但绑定放在体验 LOOP 通过之后。

GitHub 的接法是个人设置里「连接 GitHub」，设备码授权后选择仓库。平台内置了授权应用，不必申请 PAT，仍可以手填 PAT。GitLab、Gitea、Gogs 走文档里的 Git SSH。CNB 官方只支持 HTTPS 加访问令牌，README 给了文档链接 `https://docs.cnb.cool/zh/guide/git-access.html`。案例仓库在 `git.example.com`，既不是 GitHub 也不是这三家的默认实例。用哪一种协议，以那台 Git 服务器实际开的端口为准。本书不编造 `git.example.com` 的 SSH 端口。

## 2.7 执行器先选 Codex，并决定 Key 在哪

首页对话、需求澄清、机器人回复、通知汇报、运行评测和静态预览都可以选 CLI 和模型。每个 LOOP 角色可以独立选 CLI。内置交付模板跟随负责人的执行器。把使用中的流程改成别的 CLI 之后，平台可以在没装 CodeBuddy、没配它的 Key 的环境里运行。

`PROJ-123` 的 Agent 节点统一用 Codex，避免澄清和评审用了两个互不兼容的登录。脚本节点不选 CLI。

| 你有的凭据 | 配置位置 | 案例是否采用 |
| --- | --- | --- |
| Codex API Key | 个人设置。需求责任人的 Key | 不用。作者的运行走的是本机登录 |
| 本机 `codex` 已登录 | 执行机器。任务路由到这台机器，登录凭证留在本机 | 采用。见 2.8 |
| 平台共享的 CodeBuddy Key | 管理员配置，覆盖对话和 LOOP | 不采用。执行器不是 CodeBuddy |

`deploy/bind-cli.sh` 开头写明：CLI 登录凭证始终保留在本机。未绑定执行机器的角色仍走云端 API Key。这句话和 README 的执行器表一致：Codex 一行是「个人 Key；已连接的执行机器可使用本机登录」。

Claude Code 之后的七种 CLI（OpenCode、Cursor、Antigravity、Kimi、Pi、DeepSeek Harness、ZCode）即使跑在已连接的机器上，也使用责任人个人设置里的 Key，因为它们的模型配置写在私有 HOME。不要用这七种的规则去推断 Codex。Cursor CLI 和 Antigravity 的安装发生在首次对话，不会装进 LOOP 沙箱。ZCode 需要自己出现在服务或执行机器的 PATH 里。

企业微信通知用的 `wecom-cli`：从本仓库 Dockerfile 构建的平台镜像里带了它，发布镜像将在下个版本包含；原生部署要另外安装。`PROJ-123` 不依赖企业微信。

## 2.8 把 Mac 接成执行机器

部署指南：个人 runner 从执行机器页面用短时绑定码连接。安装脚本由平台提供，路径是 `/runners/install.sh`。容器镜像里带了 Linux 和 macOS 的 amd64、arm64 runner 以及 gate 二进制。

页面上如果填写了绝对路径的工作区根，连接命令会带上 `--workspace`。安装脚本把这个根写进服务参数。手工启动的 runner 接受 `--workspace` 或环境变量 `AGENTFLOW_RUNNER_WORKSPACE`。默认目录是运行服务的那个用户的 `~/.agentflow-runner/workspace`。

脚本支持的标志，以 `deploy/bind-cli.sh` 的注释和 `case` 为准：

| 标志 | 作用 |
| --- | --- |
| `--server` | 平台地址。案例写 `https://loopforge.example.com` |
| `--token` | 绑定码或接入令牌。从页面复制，不写进仓库 |
| `--name` | 显示名，默认主机名 |
| `--concurrency` | 最大并发，默认 1 |
| `--workspace` | 工作区根，必须是绝对路径 |
| `--bin-dir` | 二进制目录，默认 `~/.local/bin` |
| `--from` | 用本地已编译的 `agentflow-runner` |
| `--download-url` | 下载地址，可含 `{os}`、`{arch}` |
| `--source` | 平台没发二进制时从源码构建，需要 Go |
| `--service` | macOS 安装 launchd；Linux 有 systemd 则用户服务 |
| `--no-start` | 只写配置，不启动 |
| `--no-auto-update` | 禁止从平台自动更新。自定义二进制默认就会禁用更新 |
| `--upgrade` | 原地升级，保留配置、绑定和工作区 |
| `--uninstall` | 通知平台注销，停服务，删安装目录 |
| `--strict-https` | 兼容旧命令。省略协议时固定用 HTTPS |

把占位写全的一条命令是：

```bash
curl -fsSL https://loopforge.example.com/runners/install.sh | bash -s -- \
  --server https://loopforge.example.com \
  --token '<绑定码>' \
  --name 'starsail-mac' \
  --workspace /Users/linzhou/loopforge-workspaces \
  --service
```

绑定码只存在于操作者的密码管理器或页面上，不进 Git。`--workspace` 用绝对路径。脚本会拒绝非绝对路径和控制字符。

`--service` 在 macOS 上写入 `~/Library/LaunchAgents/com.agentflow.runner.plist` 并 `launchctl load`。日志在 runner 家目录的 `runner.log`。脚本注释写明：launchd 和 systemd 的服务环境默认只有 `/usr/bin:/bin`，不含 `~/.local/bin`、Homebrew、nvm，所以安装时会把当时的 `PATH` 写进服务环境。它不会把 `HTTPS_PROXY` 写进去。第 8 章会要求你手工补上代理变量，那是排障结论，不是安装脚本的默认行为。

Runner 只主动连接平台，不开放入站端口。平台要能被这台 Mac 访问。若 Mac 只能走本机代理，平台地址 `loopforge.example.com` 是否要进 `NO_PROXY`，取决于代理能不能通到平台。案例里平台和 `chatgpt.com` 不是同一类目的地：前者是你自己的服务，后者是 Codex 登录要访问的站点。第 8 章把这两个目的地分开写。

Runner 0.13.3 及以后，可以在已连接的个人机器卡片上改工作区根。Runner 会检查自己能写，并把设置存在本地。下一次分配工作区时生效，重启还在。已经分配的工作区保持原路径。Native 和 Docker 工作区都用这套设置。本书不把版本门槛写死成「必须 0.13.3 才能开始」，0.12.1 才是项目凭据的门槛，第 5 章。

产物单文件上限是 20 MiB。0.13.0 起，声明的文件和任务完成报告分开传输。更老的 runner 仍是 1 MiB 的内联上传，直到它们更新。`design.md` 通常远小于这个上限。若评审节点把整个仓库打进一个产物，会先撞上限，而不是先撞 Codex。

机器主人可以在设置、执行机器、共享项目里，把机器共享给自己有写权限的项目。成员要使用它，需要授权仍然有效，并且机器主人和发言人都有项目写权限。`PROJ-123` 先只共享给星帆这个项目，不要共享给体验项目。

## 2.9 沙箱驱动先记成 native，细节留给重试那一章

本章只做决定，不展开 seatbelt 的规则文件。决定是：

| 项 | 值 |
| --- | --- |
| 配置 id | `ops-native` |
| `driver` | `native` |
| 执行位置 | 2.8 的 Mac runner |
| 预期解析 | 机器上报 `darwin` 之后，`ResolveSandboxDriver` 返回 `seatbelt` |
| 不使用 | `local`。这个驱动已从配置里移除，冻结的旧快照若仍是 `local`，校验会要求改成 `native` 再发起 |

`native` 使用执行机器上的工具链和配置的环境变量。Docker 沙箱则从远端克隆。Compose 平台镜像里没有 bwrap，所以 native 要跑在 runner 上或原生安装的平台上，不能指望平台容器里创建用户命名空间。案例因此把执行放在 Mac 上，平台容器只当控制面。

macOS 上的 Docker 工作区还会用一个 Linux runner 可执行文件去做 Git 凭据和 MCP 调用。部署指南用了很长的篇幅讲 arm64、Rosetta 和 helper 的安装位置。案例的主路径是 native，不依赖这个 Linux helper。若你以后把同一个 LOOP 改回 Docker 驱动，再读那两段，不要现在就混进安装步骤。

## 2.10 升级时不要把密钥和主机名弄丢

`./start.sh pull` 会保留已有的非空 `AGENTFLOW_PROJECT_CREDENTIAL_KEY`。换掉这把密钥之后，每条旧凭据都要重新输入全部值，空白值要求旧密文仍能用当前密钥解开。第 5 章把这句话落到字段级别。

单机 Compose 会保留容器主机名，好让已有的对话和运行工作区在容器换掉之后还能找到。直接用 Docker Compose 升级、不走 `./start.sh pull` 时，先把当前容器的主机名记进 `LOOPFORGE_WORKSPACE_HOSTNAME`：

```bash
docker inspect --format '{{.Config.Hostname}}' <平台容器名>
```

容器名以你机器上 `docker ps` 的结果为准，本书不猜。这个值要和数据卷一起留着。

镜像缓存的标签、特权沙箱、依赖下载缓存是部署指南的后半部分。`PROJ-123` 的 native 路径用不到 Docker 镜像缓存。需要时再读 `docs/deployment.md` 的 Docker sandboxes 一节，不要为了「配置完整」打开特权模式。

## 2.11 本章做完时你应该看见什么

| 检查 | 期望 | 还没做 |
| --- | --- | --- |
| 浏览器能打开平台 | 登录页或已登录的首页 | 九个节点 |
| 第一个账号是管理员 | 能进平台管理 | 项目凭据 |
| 体验 LOOP | 停在审批，通过后完成 | `ops-mcp` 仓库绑定 |
| 执行机器 | Mac 显示在线，工作区根是绝对路径 | launchd 里的代理变量 |
| 沙箱决定 | 心中有 `ops-native` / `native` | 还没要求 LOOP 引用它 |

未实测清单：`./start.sh`、`curl` 安装 runner、`launchctl`、体验 LOOP 的点击。这些以官方文档和脚本为准。编写本书时没有一台可登录的实例。

2026-12-10 的这次运行，界面截图如下。版本是镜像 `ghcr.io/tencent/loopforge:0.4.5`。需求 `SAIL-1` 显示已交付。运行详情写着跑在平台服务器的 `generic-docker` 上，9 个步骤完成。执行机器页能看到另接的 `starsail-linux`，runner `0.13.5`，它在线，但这次成功的运行没有派给它。待我确认的图是同日另一次运行停在规格门时拍的，用来看审批材料，不是 `SAIL-1` 那次已经结束的门。

![需求列表里 SAIL-1 已交付](../assets/images/demo/01-issues.png)

*需求列表：SAIL-1 已交付*

![已发布的九步流程](../assets/images/demo/02-flow.png)

*流程设计器里的运维检查交付*

![运行详情九步完成](../assets/images/demo/03-run.png)

*运行详情。打开这一页时界面曾弹出 `Unknown column 'adapter'`，运行本身在接口上已是 succeeded*

![自托管 runner 在线](../assets/images/demo/04-runners.png)

*执行机器。安装命令里的绑定码已换成占位*

![待我确认停在规格门](../assets/images/demo/06-approval.png)

*另一次运行停在规格确认。产物是 proposal 和 design*

运行详情上的 SQL 报错没有挡住节点状态。本书不把它解释成「必须先修数据库才能交付」。它只说明 0.4.5 这一页有一条查询和当前表结构不一致。以源码为准：若你的版本没有这个提示，就当这次环境的界面问题。

## 2.12 真模型实跑

这一节先留空。主路径是 Claude Code CLI，二进制 `claude`，种类 `claude-code`。角色 JSON 里的 `executorId` 写 `claude`，不要写成 `claude-code`，否则保存角色会报不支持的 CLI。底层是火山方舟上的 DeepSeek：Key 和 Base URL 只填在 LoopForge 个人配置里，本书不记录这两项。

沙箱给 Claude Code 单独的私有 HOME，`CLAUDE_CONFIG_DIR` 指到该目录下的 `.claude`，不是把进程直接放在用户的 `~/.claude`。个人密钥通过 `ANTHROPIC_API_KEY` 或 `ANTHROPIC_AUTH_TOKEN` 注入，并清空 `CLAUDE_CODE_OAUTH_TOKEN`。Base URL 为空时源码才用 `https://api.anthropic.com`。主机名恰好是 `api.deepseek.com` 时，还会设置 `ENABLE_TOOL_SEARCH=false` 和 `CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS=1`。火山方舟的主机名若不是这个，这两项不会自动加上。以 `internal/runtime/claude_endpoint.go` 为准（2026-12-10，提交 `d648d89`）。

本机登录是另一条路：从 runner 账户的 `~/.claude/.credentials.json`（或 `CLAUDE_CONFIG_DIR`）复制进私有目录，跑完删除副本。续期打到 `platform.claude.com`，对不上火山方舟。作者这次要补的实跑走个人配置，不走这条 OAuth。

Codex 是可选替代，导入用 `--variant codex`。第 8 章的 `workspace routing discovery timed out` 是早前 Codex 本机登录的故障，不是这一节的记录。

编写本书时，虚拟机里没有厂商密钥，也没有跑真模型。`PUT /api/agents` 对 `executorId=mock` 返回 `不支持的 CLI：mock`，所以已经跑通的是脚本版。

补记时只写实测，对上这些格子。没有数字就空着，不要估。不要写密钥或 Base URL。

| 项 | 实跑记录 |
| --- | --- |
| 日期 | 待补 |
| 执行器 | 待补。预期是 Claude Code，`executorId=claude` |
| 平台版本 | 待补 |
| runner id 与系统 | 待补。不要写登录名以外的个人信息 |
| 沙箱 id，以及解析后的驱动 | 待补。Mac 上的 `native` 应解析为 `seatbelt` |
| 认证方式 | 待补。预期是个人配置里的 Key 加 Base URL，不是 `~/.claude` 的 OAuth |
| 运行 id 与最终状态 | 待补 |
| 规格门和验收是谁通过的 | 待补 |
| `implement` 是否写出 `opscheck/health.py` | 待补 |
| `test` 是否成功 | 待补 |
| 失败时的节点 `error` 原文 | 待补 |

导入用 `--variant claude-code`，不要加 `--approve`。步骤在 [demo/README.md](../demo/README.md)。

## 本章小结

1. 先 `./start.sh`，再体验 LOOP，最后才接真模型。主路径是 Claude Code，Codex 是可选替代。
2. 真模型跑在自托管 runner 的 `native` 沙箱上。Claude Code 的密钥放在个人配置，不放进仓库，也不依赖把 `~/.claude` 直接当成进程目录。
3. 安装脚本会把 `PATH` 写进 launchd，不会写 `HTTPS_PROXY`。
4. 平台信任已登录的全体成员，Docker 套接字等同宿主机 root。
5. 沙箱驱动写成 `native`，等机器是 darwin 时解析成 `seatbelt`。

下一步是第 3 章：在项目里建五个角色，把技能、MCP 和校验门禁挂上去。节点图在第 4 章才保存。

## 验收清单

- [ ] 说出 `./start.sh` 拉的是钉住的 GHCR 镜像，以及 `MIRROR` 不会写入 `.env`。
- [ ] 完成或按文档复述体验 LOOP：运行、停在审批、通过。
- [ ] 为 `PROJ-123` 选定本机 Codex，而不是平台共享的 CodeBuddy Key。
- [ ] 写出一条带 `--server`、`--token`、`--workspace`、`--service` 的安装命令，token 用占位。
- [ ] 指出 launchd 的 plist 默认不含代理变量。
- [ ] 说出 `AGENTFLOW_ALLOW_SIGNUP` 在不可信网络上应设为 `false`。

## 参考速查

理解主线不依赖本节。进程角色和数据目录只在你拆分 API 与 worker 时才需要。

| 项 | 值 |
| --- | --- |
| 进程角色 | `-role api`、`-role worker`、`-role all` |
| 拆分时要共享 | MySQL，以及和部署匹配的配置 |
| 控制面变量 | `AGENTFLOW_CONTROL_TOKEN`、`AGENTFLOW_CONTROL_URL`、`AGENTFLOW_WORKER_URL` |
| 平台 MCP 地址 | `AGENTFLOW_PLATFORM_MCP_URL`，必须是执行容器能够访问的平台 URL |
| 工作区空闲 | `AGENTFLOW_WORKSPACE_IDLE_TIMEOUT`，Go 的 duration，默认 `1h` |
| 数据目录 | `LOOPFORGE_DATA_DIR`，默认 `./.data` |
| 对话目录 | Compose 把 `AGENTFLOW_CONVERSATION_DIR` 设为 `${LOOPFORGE_DATA_DIR}/conversations` |
| 助手状态 | `AGENTFLOW_ASSISTANT_SESSION_DIR`，Compose 里是数据卷上的 `/data/assistant`，不挂进工作区 |

`AGENTFLOW_CONVERSATION_DIR` 若在平台容器里没设置，对话根会落到助手目录；那个目录在只读文件系统上时，打开对话工作区会失败，文档里的错误片段是 `mkdirat ... read-only file system`。Compose 安装已经设置了这个变量。你自己改 `compose.yaml` 时不要把它删掉。

账号命令再次列出，避免和安装命令混在一段里：

```bash
printf '%s\n' "$account_password" | go run ./cmd/loopforge-account -user linzhou
go run ./cmd/loopforge-account -user linzhou -disable
go run ./cmd/loopforge-account -user linzhou -enable
```

第二条和第三条不读密码。`-admin` 不要加在普通的林舟账号上，除非他确实要管整个实例。

## 延伸阅读

- 第 3 章：角色上的 `skills`、`mcpServers`、`platformMcp` 和 `verification`。
- 第 5 章：`AGENTFLOW_PROJECT_CREDENTIAL_KEY` 缺失时为什么是 503。
- 第 8 章：给已经装好的 launchd 补 `HTTPS_PROXY` 和 `NO_PROXY`。
- [部署指南的账号一节](https://github.com/Tencent/LoopForge/blob/main/docs/deployment.md)：头登录和注册开关的原文。
- [MCP 书](../../mcp/index.html)：执行器列表里的 MCP 是服务器定义，协议本身在那本书。
