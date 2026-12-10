#!/usr/bin/env python3
"""Import this demo into a LoopForge that is already running.

  # 无模型密钥，复跑本书已经跑通的脚本版，并自动点两道审批：
  LOOPFORGE_PASSWORD='...' python3 import_demo.py --variant script --dispatch --approve

  # 真模型主路径：Claude Code（executorId=claude，种类 claude-code）。不要加 --approve。
  LOOPFORGE_PASSWORD='...' LOOPFORGE_RUNNER='runner-...' LOOPFORGE_SANDBOX='your-native' \
    python3 import_demo.py --variant claude-code --dispatch

  # 可选替代：Codex。同样不要加 --approve。
  LOOPFORGE_PASSWORD='...' LOOPFORGE_RUNNER='runner-...' LOOPFORGE_SANDBOX='your-native' \
    python3 import_demo.py --variant codex --dispatch

环境变量：
  LOOPFORGE_URL       默认 http://127.0.0.1:8090
  LOOPFORGE_USER      默认 linzhou。实例还没有任何账号时会注册并成为管理员。
  LOOPFORGE_PASSWORD  必填。不要写进仓库。
  LOOPFORGE_PROJECT   默认 starsail
  LOOPFORGE_RUNNER    可选。写到每个 agent 节点的 executionRunnerId。
  LOOPFORGE_SANDBOX   claude-code 与 codex 变体必填，替换 REPLACE_WITH_NATIVE_SANDBOX。
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
BASE = os.environ.get("LOOPFORGE_URL", "http://127.0.0.1:8090").rstrip("/")
ORIGIN = BASE


class Client:
    def __init__(self) -> None:
        self.cookie = ""

    def call(self, method: str, path: str, body=None, expect=(200, 201, 204)):
        headers = {"Accept": "application/json", "Origin": ORIGIN}
        data = None
        if self.cookie:
            headers["Cookie"] = self.cookie
        if body is not None:
            data = json.dumps(body).encode()
            headers["Content-Type"] = "application/json"
        req = urllib.request.Request(BASE + path, data=data, headers=headers, method=method)
        try:
            with urllib.request.urlopen(req, timeout=90) as resp:
                raw = resp.read()
                if resp.headers.get("Set-Cookie"):
                    self.cookie = resp.headers.get("Set-Cookie").split(";", 1)[0]
                status, text = resp.status, raw.decode()
        except urllib.error.HTTPError as err:
            status, text = err.code, err.read().decode()
        if status not in expect:
            raise SystemExit(f"{method} {path} -> {status}: {text[:900]}")
        if not text:
            return None
        try:
            return json.loads(text)
        except json.JSONDecodeError:
            return text


def login(c: Client, user: str, password: str) -> dict:
    setup = c.call("GET", "/api/auth/setup")
    if setup.get("needsSetup"):
        logged = c.call("POST", "/api/auth/register", {"login": user, "password": password})
        print("registered", user, "admin", logged.get("admin"))
    else:
        logged = c.call("POST", "/api/auth/password", {"login": user, "password": password})
        print("logged in", user)
    return logged["user"]


def ensure_project(c: Client, project_id: str, owner_id: int) -> None:
    existing = c.call("GET", f"/api/projects/{project_id}", expect=(200, 404))
    if isinstance(existing, dict) and existing.get("id") == project_id:
        print("project", project_id)
        return
    c.call(
        "POST",
        "/api/projects",
        {
            "id": project_id,
            "key": "SAIL",
            "name": "星帆出海",
            "description": "LoopForge 书的示例项目。编号与域名都是占位。",
            "ownerId": owner_id,
        },
    )
    print("created project", project_id)


def upload_skill(c: Client, project_id: str) -> None:
    skill_id = "loopforge-jira"
    root = HERE / "skill" / "loopforge-jira"
    existing = c.call("GET", f"/api/skills?projectId={project_id}")
    ids = {item.get("id") for item in existing} if isinstance(existing, list) else set()
    if skill_id not in ids:
        c.call(
            "PUT",
            "/api/skills",
            {
                "id": skill_id,
                "name": "loopforge-jira",
                "projectId": project_id,
                "description": "示例技能。默认干跑。环境变量不能单独打开发写。",
            },
        )
    boundary = "----loopforgeDemo"
    chunks = []
    files = [
        root / "SKILL.md",
        root / "scripts" / "brief.sh",
        root / "scripts" / "dor.sh",
        root / "scripts" / "ship.sh",
    ]
    paths = ["SKILL.md", "scripts/brief.sh", "scripts/dor.sh", "scripts/ship.sh"]
    for path, logical in zip(files, paths):
        chunks.append(f"--{boundary}\r\n".encode())
        chunks.append(
            f'Content-Disposition: form-data; name="files"; filename="{logical}"\r\n\r\n'.encode()
        )
        chunks.append(path.read_bytes())
        chunks.append(b"\r\n")
        chunks.append(f"--{boundary}\r\n".encode())
        chunks.append(b'Content-Disposition: form-data; name="paths"\r\n\r\n')
        chunks.append(logical.encode())
        chunks.append(b"\r\n")
    chunks.append(f"--{boundary}--\r\n".encode())
    req = urllib.request.Request(
        BASE + f"/api/skills/{skill_id}/files",
        data=b"".join(chunks),
        headers={
            "Accept": "application/json",
            "Origin": ORIGIN,
            "Cookie": c.cookie,
            "Content-Type": f"multipart/form-data; boundary={boundary}",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            print("skill files", resp.status)
    except urllib.error.HTTPError as err:
        raise SystemExit(f"skill upload {err.code}: {err.read()[:600]!r}")


def put_agents(c: Client, project_id: str, variant: str) -> None:
    agents = json.loads((HERE / f"agents.{variant}.json").read_text(encoding="utf-8"))
    for agent in agents:
        agent = dict(agent)
        agent["projectId"] = project_id
        c.call("PUT", "/api/agents", agent)
        print("agent", agent["id"], agent.get("executorId") or "(跟随负责人默认执行器)")


def put_workflow(c: Client, project_id: str, variant: str, sandbox: str, runner: str) -> None:
    wf = json.loads((HERE / f"workflow.{variant}.json").read_text(encoding="utf-8"))
    wf["projectId"] = project_id
    if variant in {"codex", "claude-code"}:
        if not sandbox or sandbox == "REPLACE_WITH_NATIVE_SANDBOX":
            raise SystemExit(f"{variant} 变体需要 LOOPFORGE_SANDBOX，填执行机器上的 native 沙箱 id")
        wf["sandboxProfileId"] = sandbox
    elif sandbox:
        wf["sandboxProfileId"] = sandbox
    if runner:
        for node in wf["nodes"]:
            if node.get("type") == "agent":
                node["executionRunnerId"] = runner
    current = c.call("GET", "/api/workflows/ops-mcp-delivery", expect=(200, 404))
    if isinstance(current, dict) and current.get("id"):
        wf["revision"] = current.get("revision") or 0
    else:
        wf["revision"] = 0
    wf["status"] = "draft"
    c.call("PUT", "/api/workflows", wf)
    published = c.call("POST", "/api/workflows/ops-mcp-delivery/publish", {})
    print("published", published.get("status"), "revision", published.get("revision"))


def dispatch_and_maybe_approve(c: Client, project_id: str, approve: bool) -> None:
    issue = c.call(
        "POST",
        "/api/issues",
        {
            "projectId": project_id,
            "title": "为运维值班交付只读健康检查",
            "description": "外部编号 PROJ-123 只是占位。验收：工作区里有 opscheck/health.py，并且断言通过。",
            "priority": "medium",
            "kind": "requirement",
            "status": "todo",
            "workflowId": "ops-mcp-delivery",
        },
    )
    print("issue", issue.get("id"), "number", issue.get("number"))
    c.call("POST", f"/api/issues/{issue['id']}/dispatch", {"workflowId": "ops-mcp-delivery"})
    run_id = ""
    for _ in range(40):
        runs = c.call("GET", f"/api/issues/{issue['id']}/runs")
        if isinstance(runs, dict):
            runs = runs.get("items") or runs.get("runs") or []
        if runs:
            run_id = runs[0].get("id") or runs[0].get("runId")
            break
        time.sleep(1)
    if not run_id:
        raise SystemExit("dispatch produced no run")
    print("run", run_id)
    if not approve:
        print("停在这里。到「待我确认」处理 spec-gate 和 accept。")
        return
    deadline = time.time() + 360
    approved = set()
    while time.time() < deadline:
        run = c.call("GET", f"/api/runs/{run_id}")
        status = run.get("status")
        nodes = run.get("nodes") or {}
        print(status, ",".join(f"{k}:{v.get('status')}" for k, v in nodes.items()))
        if status == "succeeded":
            return
        if status in {"failed", "cancelled", "rejected"}:
            raise SystemExit(f"run ended {status}: {run.get('error')}")
        for node_id, node in nodes.items():
            if node.get("status") == "waiting_approval" and node_id not in approved:
                c.call("POST", f"/api/runs/{run_id}/approve", {"nodeId": node_id, "context": "demo 确认"})
                approved.add(node_id)
                print("approved", node_id)
        time.sleep(2)
    raise SystemExit("timed out")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--variant", choices=("script", "claude-code", "codex"), default="script")
    parser.add_argument("--dispatch", action="store_true")
    parser.add_argument("--approve", action="store_true", help="脚本版可自动点审批。真模型版不要加。")
    args = parser.parse_args()
    password = os.environ.get("LOOPFORGE_PASSWORD", "")
    if not password:
        raise SystemExit("Set LOOPFORGE_PASSWORD")
    if args.approve and args.variant != "script":
        raise SystemExit("不要对 claude-code 或 codex 变体加 --approve。两道门留给人。")
    user = os.environ.get("LOOPFORGE_USER", "linzhou")
    project_id = os.environ.get("LOOPFORGE_PROJECT", "starsail")
    sandbox = os.environ.get("LOOPFORGE_SANDBOX", "")
    runner = os.environ.get("LOOPFORGE_RUNNER", "")
    c = Client()
    person = login(c, user, password)
    ensure_project(c, project_id, person["id"])
    upload_skill(c, project_id)
    put_agents(c, project_id, args.variant)
    put_workflow(c, project_id, args.variant, sandbox, runner)
    if args.dispatch:
        dispatch_and_maybe_approve(c, project_id, args.approve)
    else:
        print("已导入。打开流程模板「运维检查交付」后手动运行，或加上 --dispatch。")


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        sys.exit(130)
