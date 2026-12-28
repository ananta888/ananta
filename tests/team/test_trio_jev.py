import io

import pytest
from PIL import Image

from agent.services import trio_jev as jev


def test_manual_crop_only(monkeypatch):
    monkeypatch.setattr(jev, "read_api_key", lambda: "unit-test")
    buf = io.BytesIO()
    Image.new("RGB", (95, 30)).save(buf, "PNG")
    answer = {"choice": "dialog", "confidence": 0.96, "type": "choice"}

    class Reply:
        status_code = 200

        def json(self):
            return {"model": "jev-1.14.0", "answers": {"surface": answer}}

    def post(session, url, **kw):
        assert url == "https://api.typesafe.ai/v1/systemone"
        assert not session.trust_env and not kw["allow_redirects"]
        assert kw["headers"]["TypeSafe-Danger-Zone-Images"] == "true"
        assert set(kw["json"]) == {"assets", "questions", "state", "model"}
        encoded = kw["json"]["assets"]["<screen>"]["data_base64"]
        assert Image.open(io.BytesIO(jev.base64.b64decode(encoded))).size == (320, 320)
        return Reply()

    monkeypatch.setattr(jev.requests.Session, "post", post)
    data = jev.classify(buf.getvalue(), 5000)
    assert data["grants_permission"] is False
    assert data["fields"]["surface"]["hub_action"] == "confirm"
    for key, value in (("confidence", float("nan")), ("confidence", True), ("choice", "click")):
        old = answer[key]
        answer[key] = value
        with pytest.raises(jev.VisionRequestError):
            jev.classify(buf.getvalue(), 5000)
        answer[key] = old


def test_missing_key_and_invalid_image(monkeypatch):
    for key, reason in [(None, "jev.key_missing"), ("unit-test", "jev.image")]:
        monkeypatch.setattr(jev, "read_api_key", lambda key=key: key)
        with pytest.raises(jev.VisionRequestError) as err:
            jev.classify(b"invalid", 5000)
        assert err.value.code == reason


def test_live_uses_one_asset_and_stays_put_on_uncertainty(monkeypatch):
    monkeypatch.setattr(jev, "read_api_key", lambda: "unit-test")
    buf = io.BytesIO()
    Image.new("RGB", (640, 360)).save(buf, "PNG")
    usage = {"input_tokens": 1234, "output_tokens": 45}

    class Reply:
        status_code = 200

        def json(self):
            return {
                "model": "jev-1.14.0",
                "usage": usage,
                "answers": {
                    "surface": {"type": "choice", "choice": "dialog", "confidence": 0.99},
                    "space": {"type": "choice", "choice": "bottom_left", "confidence": 0.4},
                    "help": {"type": "choice", "choice": "dialog", "confidence": 0.92},
                },
            }

    def post(session, url, **kw):
        assert len(kw["json"]["assets"]) == 1
        assert set(kw["json"]["questions"]) == {"surface", "space", "help"}
        return Reply()

    monkeypatch.setattr(jev.requests.Session, "post", post)
    data = jev.classify(buf.getvalue(), 5000, live=True)
    assert data["space"] == "stay" and data["help"] == "dialog"
    assert data["grants_permission"] is False
    assert data["input_tokens"] == 1234 and data["output_tokens"] == 45
    usage["input_tokens"] = -1
    with pytest.raises(jev.VisionRequestError):
        jev.classify(buf.getvalue(), 5000, live=True)


@pytest.mark.parametrize("motion", [*jev.MOTION])
def test_movement_prompt_is_scoped(monkeypatch, motion):
    monkeypatch.setattr(jev, "read_api_key", lambda: "unit-test")
    buf = io.BytesIO()
    Image.new("RGB", (320, 320)).save(buf, "PNG")

    class Reply:
        status_code = 200

        def json(self):
            return {
                "model": "jev-1.14.0",
                "usage": {"input_tokens": 2000, "output_tokens": 80},
                "answers": {
                    key: {"type": "choice", "choice": value, "confidence": 0.9}
                    for key, value in (("space", "top_left"), ("help", "quiet"), ("surface", "other"))
                },
            }

    def post(session, url, **kw):
        payload = kw["json"]
        assert jev.MOTION[motion] in payload["questions"]["space"]["instructions"]
        assert ("bottom_right" in payload["state"]) == (motion in ("follow", "predict", "lurk"))
        return Reply()

    monkeypatch.setattr(jev.requests.Session, "post", post)
    result = jev.classify(buf.getvalue(), 5000, live=True, motion=motion, anchor="bottom_right")
    assert result["space"] == ("stay" if motion == "still" else "top_left")
    assert result["input_tokens"] == 2000
    with pytest.raises(jev.VisionRequestError):
        jev.classify(buf.getvalue(), 5000, live=True, motion=motion, anchor="arbitrary data")
