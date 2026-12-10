"""只读健康检查。示例仓库，不连接任何真实运维系统。"""


def ready():
    return {"status": "ok", "service": "ops-check"}
