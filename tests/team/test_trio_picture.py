import base64
import io
import json
from types import SimpleNamespace
from unittest.mock import Mock

import pytest
from PIL import Image

from agent.routes import chat_trio_routes, vision_decision
from agent.services import trio_picture as pictures
from agent.services.vision_decision_provider import VisionDecisionConfig
from desktop.windows.picture_payload import chat_payload
from tests.support import admin_login_token


@pytest.fixture
def crop():
    out = io.BytesIO()
    Image.new("RGB", (80, 48), "blue").save(out, format="PNG")
    return dict(
        image=pictures.PREFIX + base64.b64encode(out.getvalue()).decode(),
        gpu="qwen",
        style="normal",
        history=[],
        mode="chat",
        message="",
        screen={"surface": "other", "text": ""},
    )


@pytest.fixture
def send(client, monkeypatch):
    auth = {"Authorization": "Bearer " + admin_login_token(client)}
    runtime = SimpleNamespace(
        provider=SimpleNamespace(config=VisionDecisionConfig(enabled=True, api_key="test-key-local-0001"))
    )
    monkeypatch.setattr(vision_decision, "_runtime_or_response", lambda: (runtime, None))
    monkeypatch.setattr(chat_trio_routes, "generate_text", Mock(side_effect=AssertionError("text fallback")))
    return lambda data: client.post("/api/chat/trio/ananta/picture", json=data, headers=auth)


@pytest.mark.parametrize("profile", ["qwen", "inkling", "qwen4", "nanbeige"])
def test_pixels_without_ocr_and_follow_up(send, crop, monkeypatch, profile):
    crop["gpu"] = profile
    calls = []

    def request(self, method, url, *, headers, body, timeout_s):
        assert url == "http://127.0.0.1:8096/v1/trio/picture"
        data = json.loads(body)
        assert data["profile"] == profile
        clean = chat_payload(data["payload"], profile=profile)
        assert clean["chat_template_kwargs"] == (
            {"reasoning_effort": "none"} if profile == "inkling" else {"enable_thinking": False}
        )
        if profile == "nanbeige":
            assert (clean["temperature"], clean["top_p"], clean["top_k"]) == (0.6, 0.95, 20)
        else:
            assert clean["temperature"] == 0.1
        if profile == "inkling":
            assert clean["continue_final_message"] and not clean["add_generation_prompt"]
            assert clean["messages"][-1]["role"] == "assistant"
        image, text = clean["messages"][-2 if profile == "inkling" else -1]["content"]
        with Image.open(io.BytesIO(base64.b64decode(image["image_url"]["url"].split(",")[1]))) as im:
            assert im.getpixel((1, 1)) == (0, 0, 255)
        calls.append(text["text"])
        return 200, b'{"choices":[{"message":{"content":"Blau"}}]}'

    monkeypatch.setattr(pictures.HttpClientTransport, "request", request)
    assert send(crop).json["data"]["picture"]
    assert (
        send(dict(crop, message="Welche Farbe?", history=[{"role": "assistant", "content": "Blau"}])).json["data"][
            "reply"
        ]
        == "Blau"
    )
    assert "Rückfrage" in calls[0] and "Welche Farbe?" in calls[1]


def test_picture_never_falls_back(send, crop, monkeypatch):
    mock = Mock(return_value=(503, b"{}"))
    monkeypatch.setattr(pictures.HttpClientTransport, "request", mock)
    assert send(crop).status_code == 503
    for changes in (
        dict(image="https://invalid"),
        dict(gpu="remote"),
        dict(image="data:image/png;base64,AAAA"),
        dict(history=[{"role": "system", "content": "x"}]),
    ):
        assert send(dict(crop, **changes)).status_code == 400
    assert mock.call_count == 1
    with pytest.raises(PermissionError):
        pictures.local_reply(crop, "Luna", "kurz", VisionDecisionConfig(enabled=True, url="https://invalid"))


def test_relay_rejects_external_image(crop):
    payload = pictures.message_payload(crop, "Luna", "kurz", VisionDecisionConfig(enabled=True))
    payload["messages"][-1]["content"][0]["image_url"]["url"] = "https://invalid"
    with pytest.raises(ValueError):
        chat_payload(payload)


def test_browser_requires_pixel_reply(crop):
    from desktop.companion.core import handle

    request = dict(crop, role="luna", op="picture")
    hub = Mock(return_value={"value": "nur Text"})
    assert "error" in handle(request, hub, None)
    hub.assert_called_once_with("picture", "luna", crop)
    hub.return_value = {"value": "Blau", "picture": True}
    assert handle(request, hub, None) == hub.return_value
