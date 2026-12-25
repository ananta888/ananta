import pytest

from desktop.companion.mobile_session import Pair, app_for


@pytest.fixture()
def mobile():
    clock = [100]
    pair = Pair("100.64.0.1:9486", "100.64.0.2", lambda: clock[0])
    calls = []

    def record(*args):
        calls.append(args)

    client = app_for(pair, record, record, lambda: (1920, 1080, b"fake")).test_client()

    def send(op, token=None, ip=pair.phone, role="luna", **body):
        return client.post(
            "/api",
            headers={
                "Origin": "http://" + pair.address,
                "X-Forwarded-For": ip,
                "X-Forwarded-Host": pair.address,
                "X-Forwarded-Proto": "http",
                "Authorization": "Bearer " + (token or pair.token or ""),
            },
            json=dict(op=op, role=role, **body),
        )

    return pair, send, calls, clock


def test_pair_once_and_expire(mobile):
    pair, send, _, clock = mobile
    pin = pair.pin
    assert send("pair", pin, ip="100.64.0.3").status_code == 403
    assert send("pair", "invalid").status_code == 401
    assert send("pair", pin).status_code == 200
    assert send("pair", pin).status_code == 401
    assert send("state").json["rights"] == []
    assert send("frame").status_code == 403
    assert send("grant").status_code == 403
    clock[0] += 8 * 3600
    assert send("state").status_code == 401


def test_separate_roles_and_stale_frames(mobile):
    pair, send, calls, clock = mobile
    send("pair", pair.pin)
    pair.change("luna", "screen")
    assert send("frame", role="ananta").status_code == 403
    f = send("frame").headers["X-Frame"]
    assert send("mouse", frame=f, x=0, y=0).status_code == 403
    pair.change("luna", "mouse")
    assert send("mouse", frame=f, x=0, y=0).status_code == 409
    clock[0] += 1
    f = send("frame").headers["X-Frame"]
    assert send("mouse", frame=f, x=1.1, y=0).status_code == 400
    assert send("keyboard", frame=f, text="Test").status_code == 403
    assert send("mouse", frame=f, x=1, y=1).status_code == 200
    assert calls == [("mouse", (1919, 1079, 0, 0), "")]
    assert send("mouse", frame=f, x=1, y=1).status_code == 409
    clock[0] += 1
    f = send("frame").headers["X-Frame"]
    clock[0] += 6
    assert send("mouse", frame=f, x=1, y=1).status_code == 409
    assert len(calls) == 1


def test_stop_and_limits(mobile):
    pair, send, calls, clock = mobile
    send("pair", pair.pin)
    pair.change("all", "toggle")
    f = send("frame").headers["X-Frame"]
    assert send("keyboard", frame=f, text="line\n").status_code == 400
    assert send("keyboard", frame=f, text="Text").status_code == 200
    assert len(calls) == 1
    assert send("stop").status_code == 200
    assert not any(pair.grants.rights.values())
    assert send("frame").status_code == 401
