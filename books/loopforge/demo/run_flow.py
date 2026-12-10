#!/usr/bin/env python3
"""Drive a LoopForge project through clarify → deliver without a vendor model key.

Requires a running platform (see README.md). Uses the session cookie from
POST /api/auth/register or POST /api/auth/password. Does not print the password.
"""

from __future__ import annotations

import json
import os
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

BASE = os.environ.get("LOOPFORGE_URL", "http://127.0.0.1:8090").rstrip("/")
USER = os.environ.get("LOOPFORGE_USER", "linzhou")
PASSWORD = os.environ.get("LOOPFORGE_PASSWORD", "")
ORIGIN = BASE if "://" in BASE else "http://127.0.0.1:8090"

HERE = Path(__file__).resolve().parent
HEALTH = (HERE / "ops-check" / "opscheck" / "health.py").read_text(encoding="utf-8")
TEST = (HERE / "ops-check" / "tests" / "test_health.py").read_text(encoding="utf-8")


class Client:
    def __init__(self) -> None:
        self.cookie = ""

    def call(self, method: str, path: str, body=None, expect=(200, 201, 204), files=None):
        data = None
        headers = {"Accept": "application/json", "Origin": ORIGIN}
        if self.cookie:
            headers["Cookie"] = self.cookie
        if files is not None:
            data = files
            # files is already bytes with content-type in headers via caller
        elif body is not None:
            data = json.dumps(body).encode()
            headers["Content-Type"] = "application/json"
        req = urllib.request.Request(BASE + path, data=data, headers=headers, method=method)
        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                raw = resp.read()
                set_cookie = resp.headers.get("Set-Cookie")
                if set_cookie:
                    self.cookie = set_cookie.split(";", 1)[0]
                status = resp.status
                text = raw.decode()
        except urllib.error.HTTPError as err:
            status = err.code
            text = err.read().decode()
        if status not in expect:
            raise SystemExit(f"{method} {path} -> {status}: {text[:800]}")
        if not text:
            return None
        ctype = ""
        try:
            return json.loads(text)
        except json.JSONDecodeError:
            return text


def multipart(parts: list[tuple[str, str, bytes]]) -> tuple[bytes, str]:
    boundary = "----loopforgeDemoBoundary"
    chunks: list[bytes] = []
    for field, filename, content in parts:
        chunks.append(f"--{boundary}\r\n".encode())
        if filename:
            chunks.append(
                f'Content-Disposition: form-data; name="{field}"; filename="{filename}"\r\n'.encode()
            )
            chunks.append(b"Content-Type: text/plain\r\n\r\n")
        else:
            chunks.append(f'Content-Disposition: form-data; name="{field}"\r\n\r\n'.encode())
        chunks.append(content)
        chunks.append(b"\r\n")
    chunks.append(f"--{boundary}--\r\n".encode())
    return b"".join(chunks), f"multipart/form-data; boundary={boundary}"


def main() -> None:
    if not PASSWORD:
        raise SystemExit("Set LOOPFORGE_PASSWORD")
    c = Client()
    setup = c.call("GET", "/api/auth/setup")
    print("setup", setup)
    if setup.get("needsSetup"):
        user = c.call("POST", "/api/auth/register", {"login": USER, "password": PASSWORD})
        print("registered", user.get("user", {}).get("loginName"), "admin", user.get("admin"))
    else:
        user = c.call("POST", "/api/auth/password", {"login": USER, "password": PASSWORD})
        print("logged in", user.get("user", {}).get("loginName"))
    uid = user["user"]["id"]

    project_id = "starsail"
    existing = c.call("GET", f"/api/projects/{project_id}", expect=(200, 404))
    if isinstance(existing, dict) and existing.get("id") == project_id:
        print("project exists")
    else:
        created = c.call(
            "POST",
            "/api/projects",
            {
                "id": project_id,
                "key": "SAIL",
                "name": "星帆出海",
                "description": "LoopForge 书的示例项目。编号与域名都是占位。",
                "ownerId": uid,
            },
            expect=(200, 201),
        )
        print("project", created.get("id") if isinstance(created, dict) else created)

    skill_id = "loopforge-jira"
    skills = c.call("GET", f"/api/skills?projectId={project_id}")
    have = {item.get("id") for item in (skills or [])} if isinstance(skills, list) else set()
    if skill_id not in have:
        c.call(
            "PUT",
            "/api/skills",
            {
                "id": skill_id,
                "name": "loopforge-jira",
                "projectId": project_id,
                "description": "示例技能：brief / dor / ship。默认干跑。环境变量不能单独打开发写。",
            },
        )
        body, ctype = multipart(
            [
                ("files", "SKILL.md", b"# loopforge-jira\n\nbrief, dor, ship. Default dry-run.\n"),
                ("paths", "", b"SKILL.md"),
                (
                    "files",
                    "scripts/ship.sh",
                    b"""#!/bin/sh
# Example only. A real Jira host is not contacted.
if [ "${JIRA_WRITEBACK_DRY_RUN:-1}" = "0" ] && [ ! -f "${AGENTFLOW_WORKSPACE:-.}/ALLOW_WRITEBACK" ]; then
  echo "refused: environment variable alone cannot enable writeback"
  exit 1
fi
echo "dry-run ship PROJ-123"
""",
                ),
                ("paths", "", b"scripts/ship.sh"),
            ]
        )
        # rebuild properly: two files need two paths fields
        body, ctype = multipart_files()
        req_headers_body = body
        data = req_headers_body
        headers_note = ctype
        request = urllib.request.Request(
            BASE + f"/api/skills/{skill_id}/files",
            data=data,
            headers={
                "Accept": "application/json",
                "Origin": ORIGIN,
                "Cookie": c.cookie,
                "Content-Type": headers_note,
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(request, timeout=60) as resp:
                print("skill files", resp.status)
        except urllib.error.HTTPError as err:
            raise SystemExit(f"skill upload {err.code}: {err.read()[:500]!r}")
    else:
        print("skill exists")

    mock_ok = False
    try:
        c.call(
            "PUT",
            "/api/agents",
            {
                "id": "reviewer",
                "name": "评审",
                "projectId": project_id,
                "description": "无厂商密钥时尝试 mock 执行器",
                "executorId": "mock",
                "prompt": "阅读 design.md，写出评审结论。[[mock:gate=pass]]",
                "skills": [],
                "mcpServers": [],
                "platformMcp": False,
                "verification": [],
            },
        )
        mock_ok = True
        print("mock executor accepted by API")
    except SystemExit as err:
        print("mock executor rejected:", err)

    # Roles that do not execute a CLI. Empty executorId follows the user's default.
    for agent in [
        ("clarifier", "澄清", "只整理需求，不改仓库。"),
        ("designer", "方案", "只写 design.md 与 tasks.md。"),
        ("implementer", "实现", "只按 tasks.md 改代码。"),
        ("releaser", "合并请求", "只准备合并说明，不推送到真实远端。"),
    ]:
        c.call(
            "PUT",
            "/api/agents",
            {
                "id": agent[0],
                "name": agent[1],
                "projectId": project_id,
                "description": agent[2],
                "prompt": agent[2] + " 本次运行不调用该角色，改由脚本节点写出同名产物。",
                "skills": ["loopforge-jira"] if agent[0] == "clarifier" else [],
                "mcpServers": [],
                "platformMcp": False,
            },
            expect=(200, 201),
        )
    if not mock_ok:
        c.call(
            "PUT",
            "/api/agents",
            {
                "id": "reviewer",
                "name": "评审",
                "projectId": project_id,
                "description": "目录中的评审角色。本次运行的 review 节点是脚本。",
                "prompt": "只根据 diff 列问题。不要改外部跟踪器。",
                "skills": [],
                "mcpServers": [],
                "platformMcp": True,
            },
            expect=(200, 201),
        )
    print("roles saved, mock_ok", mock_ok)

    nodes = workflow_nodes(mock_ok)
    edges = [
        {"id": f"e{i}", "source": nodes[i]["id"], "target": nodes[i + 1]["id"], "when": "success"}
        for i in range(len(nodes) - 1)
    ]
    wf = {
        "id": "ops-mcp-delivery",
        "name": "运维检查交付",
        "projectId": project_id,
        "description": "无厂商密钥。Agent 步骤由脚本代替；审批是真人点击。",
        "status": "draft",
        "revision": 0,
        "sandboxProfileId": "generic-docker",
        "metricCategory": "requirement",
        "sopLane": "backend",
        "nodes": nodes,
        "edges": edges,
    }
    c.call("PUT", "/api/workflows", wf)
    pub = c.call("POST", "/api/workflows/ops-mcp-delivery/publish", {})
    print("published", pub.get("status") if isinstance(pub, dict) else pub)

    issue = c.call(
        "POST",
        "/api/issues",
        {
            "projectId": project_id,
            "title": "为运维值班交付只读健康检查",
            "description": "外部编号 PROJ-123 只是占位，不要把它写成工蜂或 TAPD 的 id。\n\n验收：工作区里有 opscheck/health.py，并且断言通过。",
            "priority": "medium",
            "kind": "requirement",
            "status": "todo",
            "workflowId": "ops-mcp-delivery",
        },
        expect=(200, 201),
    )
    print("issue", issue.get("id"), "number", issue.get("number"))
    c.call("POST", f"/api/issues/{issue['id']}/dispatch", {"workflowId": "ops-mcp-delivery"})
    runs = []
    for _ in range(30):
        runs = c.call("GET", f"/api/issues/{issue['id']}/runs")
        if isinstance(runs, dict):
            runs = runs.get("items") or runs.get("runs") or []
        if runs:
            break
        time.sleep(1)
    if not runs:
        raise SystemExit("dispatch produced no run")
    run_id = runs[0].get("id") or runs[0].get("runId")
    print("run", run_id)
    drive(c, run_id)
    final = c.call("GET", f"/api/runs/{run_id}")
    print("FINAL", final.get("status"))
    Path("/tmp/loopforge-run-id.txt").write_text(run_id + "\n", encoding="utf-8")
    Path("/tmp/loopforge-run.json").write_text(json.dumps(final, ensure_ascii=False, indent=2), encoding="utf-8")


def multipart_files() -> tuple[bytes, str]:
    skill = b"# loopforge-jira\n\nScripts: brief, dor, ship.\nDefault is dry-run.\nAn environment variable alone must not enable writeback.\n"
    ship = b"""#!/bin/sh
if [ "${JIRA_WRITEBACK_DRY_RUN:-1}" = "0" ] && [ ! -f "${AGENTFLOW_WORKSPACE:-.}/ALLOW_WRITEBACK" ]; then
  echo "refused: environment variable alone cannot enable writeback"
  exit 1
fi
echo "dry-run ship PROJ-123"
"""
    return multipart(
        [
            ("files", "SKILL.md", skill),
            ("files", "ship.sh", ship),
            ("paths", "", b"SKILL.md"),
            ("paths", "", b"scripts/ship.sh"),
        ]
    )


def sh(body: str) -> str:
    return body.strip() + "\n"


def workflow_nodes(mock_ok: bool) -> list[dict]:
    clarify = {
        "id": "clarify",
        "name": "澄清",
        "type": "script",
        "scriptLanguage": "shell",
        "executionScope": "run",
        "maxAttempts": 1,
        "metricStage": "clarification",
        "script": sh(
            """
mkdir -p reports
cat > reports/proposal.md <<'EOF'
# 提案

只交付只读健康检查。不连接真实运维系统。外部编号 PROJ-123 是占位。
EOF
"""
        ),
        "artifactOutputs": [
            {"name": "proposal", "path": "reports/proposal.md", "mediaType": "text/markdown", "required": True}
        ],
        "position": {"x": 80, "y": 160},
    }
    design = {
        "id": "design",
        "name": "方案",
        "type": "script",
        "scriptLanguage": "shell",
        "executionScope": "run",
        "maxAttempts": 1,
        "metricStage": "clarification",
        "script": sh(
            """
mkdir -p specs
cat > design.md <<'EOF'
# 设计

新增 opscheck.health.ready，返回 status=ok。测试用标准库断言，不访问网络。
EOF
cat > specs/health.md <<'EOF'
# 规格

ready() 返回 {"status":"ok","service":"ops-check"}。
EOF
cat > tasks.md <<'EOF'
# 任务

- 写出 opscheck/health.py
- 写出 tests/test_health.py
- 运行断言
EOF
"""
        ),
        "artifactOutputs": [
            {"name": "design", "path": "design.md", "mediaType": "text/markdown", "required": True}
        ],
        "position": {"x": 280, "y": 160},
    }
    gate = {
        "id": "spec-gate",
        "name": "规格确认",
        "type": "approval",
        "taskPrompt": "确认 design.md 只包含只读健康检查，没有写操作。",
        "rejectTo": "design",
        "maxAttempts": 1,
        "maxReworks": 3,
        "metricStage": "clarification",
        "position": {"x": 480, "y": 160},
    }
    implement = {
        "id": "implement",
        "name": "实现",
        "type": "script",
        "scriptLanguage": "shell",
        "executionScope": "run",
        "maxAttempts": 1,
        "metricStage": "development",
        "script": "mkdir -p opscheck tests\ncat > opscheck/__init__.py <<'EOF'\nfrom opscheck.health import ready\nEOF\ncat > opscheck/health.py <<'EOF'\n"
        + HEALTH
        + "EOF\ncat > tests/test_health.py <<'EOF'\n"
        + TEST
        + "EOF\nprintf 'implemented ops-check\\n' > change-notes.md\n",
        "artifactOutputs": [
            {"name": "change-notes", "path": "change-notes.md", "mediaType": "text/markdown", "required": True}
        ],
        "position": {"x": 680, "y": 160},
    }
    if mock_ok:
        review = {
            "id": "review",
            "name": "评审",
            "type": "agent",
            "agentId": "reviewer",
            "maxAttempts": 1,
            "metricStage": "development",
            "position": {"x": 880, "y": 160},
        }
    else:
        review = {
            "id": "review",
            "name": "评审",
            "type": "script",
            "scriptLanguage": "shell",
            "executionScope": "run",
            "maxAttempts": 1,
            "metricStage": "development",
            "script": sh(
                """
test -s design.md
test -s opscheck/health.py
cat > review-notes.md <<'EOF'
# 评审

脚本代替评审角色。核对 design.md 与 opscheck/health.py 都在。没有调用模型。
EOF
"""
            ),
            "artifactOutputs": [
                {"name": "review-notes", "path": "review-notes.md", "mediaType": "text/markdown", "required": True}
            ],
            "position": {"x": 880, "y": 160},
        }
    test = {
        "id": "test",
        "name": "测试",
        "type": "script",
        "scriptLanguage": "shell",
        "executionScope": "run",
        "maxAttempts": 1,
        "metricStage": "testing",
        "script": sh(
            """
python3 - <<'PY'
import pathlib, sys
sys.path.insert(0, ".")
from opscheck.health import ready
assert ready() == {"status": "ok", "service": "ops-check"}
pathlib.Path("pytest-log.txt").write_text("passed opscheck.health.ready\\n")
PY
"""
        ),
        "artifactOutputs": [
            {"name": "pytest-log", "path": "pytest-log.txt", "mediaType": "text/plain", "required": True}
        ],
        "position": {"x": 1080, "y": 160},
    }
    accept = {
        "id": "accept",
        "name": "人工验收",
        "type": "approval",
        "taskPrompt": "对照 tasks.md 查看 change-notes.md 与 pytest-log.txt。",
        "rejectTo": "implement",
        "maxAttempts": 1,
        "maxReworks": 3,
        "metricStage": "testing",
        "position": {"x": 1280, "y": 160},
    }
    mr = {
        "id": "mr",
        "name": "合并请求",
        "type": "script",
        "scriptLanguage": "shell",
        "executionScope": "run",
        "maxAttempts": 1,
        "metricStage": "development",
        "script": sh(
            """
git init -b main
git config user.email demo@example.com
git config user.name linzhou
git add opscheck tests design.md tasks.md specs change-notes.md review-notes.md reports pytest-log.txt || true
git add -A
git commit -m "ops-check health"
mkdir -p delivery
sha=$(git rev-parse --short HEAD)
cat > delivery/mr.md <<EOF
# 合并请求（本地）

没有配置 GitHub、工蜂或 TAPD。本节点只在工作区提交。
commit: ${sha}
target: main
EOF
"""
        ),
        "artifactOutputs": [
            {"name": "mr", "path": "delivery/mr.md", "mediaType": "text/markdown", "required": True}
        ],
        "position": {"x": 1480, "y": 160},
    }
    deliver = {
        "id": "deliver",
        "name": "交付",
        "type": "script",
        "scriptLanguage": "shell",
        "executionScope": "run",
        "maxAttempts": 1,
        "metricStage": "testing",
        "script": sh(
            """
# Env var alone must not flip the switch. No ALLOW_WRITEBACK file is created.
if [ "${JIRA_WRITEBACK_DRY_RUN:-1}" = "0" ] && [ ! -f ALLOW_WRITEBACK ]; then
  echo "refused" > ship-result.txt
  exit 1
fi
cat > ship-result.txt <<'EOF'
event=deliver
issue=PROJ-123
mode=dry-run
note=no Jira host was contacted
EOF
"""
        ),
        "artifactOutputs": [
            {"name": "ship", "path": "ship-result.txt", "mediaType": "text/plain", "required": True}
        ],
        "position": {"x": 1680, "y": 160},
    }
    return [clarify, design, gate, implement, review, test, accept, mr, deliver]


def drive(c: Client, run_id: str) -> None:
    deadline = time.time() + 300
    approved = set()
    while time.time() < deadline:
        run = c.call("GET", f"/api/runs/{run_id}")
        status = run.get("status")
        nodes = run.get("nodes") or {}
        summary = ",".join(f"{k}:{v.get('status')}" for k, v in nodes.items())
        print(status, summary)
        if status in {"succeeded", "failed", "cancelled", "rejected"}:
            if status != "succeeded":
                raise SystemExit(f"run ended {status}: {run.get('error')}")
            return
        for node_id, node in nodes.items():
            if node.get("status") == "waiting_approval" and node_id not in approved:
                print("approve", node_id)
                c.call("POST", f"/api/runs/{run_id}/approve", {"nodeId": node_id, "context": "demo 确认"})
                approved.add(node_id)
        time.sleep(2)
    raise SystemExit("timed out waiting for run")


if __name__ == "__main__":
    main()
