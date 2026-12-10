from opscheck.health import ready


def test_ready():
    assert ready() == {"status": "ok", "service": "ops-check"}
