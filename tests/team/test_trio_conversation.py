from unittest.mock import Mock

import pytest

from agent.routes import chat_trio_routes as routes
from tests.support import admin_login_token


@pytest.fixture
def conversation(client, monkeypatch):
    token = admin_login_token(client)
    model = Mock(return_value="Antwort")
    monkeypatch.setattr(routes, "generate_text", model)

    def send(data, name="infinity"):
        return client.post(f"/api/chat/trio/{name}", headers={"Authorization": f"Bearer {token}"}, json=data)

    return send, model


@pytest.mark.parametrize("name", ["infinity", "ananta", "luna"])
def test_scoped_trio_analysis(conversation, name):
    send, model = conversation
    history = [{"role": "user", "content": "Speichern"}]
    result = send({"message": "Risiken?", "mode": "analysis", "history": history, "style": "brief"}, name)
    assert result.status_code == 200
    assert result.json["data"] == {"reply": "Antwort", "mode": "analysis", "agent": name}
    prompt = model.call_args.kwargs["prompt"]
    assert all(term in prompt for term in (name.title(), "Speichern", "Risiken?", "Analysiere", "kurz"))
    assert not model.call_args.kwargs["tools"]


def test_conversation_needs_login(client):
    assert client.post("/api/chat/trio/luna", json={"message": "Hi"}).status_code in (401, 403)


@pytest.mark.parametrize(
    "extra",
    [
        {"message": " "},
        {"message": "a" * 4001},
        {"provider": "untrusted"},
        {"history": [{"role": "system", "content": "no"}]},
        {"history": [{"role": "assistant", "content": "text"}] * 9},
        {"mode": "execute"},
        {"style": "unsupported"},
    ],
)
def test_trio_rejects_bad_inputs(conversation, extra):
    send, model = conversation
    assert send({"message": "Test", **extra}).status_code == 400
    model.assert_not_called()


def test_no_provider_details_leak(conversation):
    send, model = conversation
    assert send({"message": "Test"}, "other").status_code == 404
    model.side_effect = RuntimeError("private-provider-details")
    result = send({"message": "Test"})
    assert result.status_code == 502
    assert b"private-provider-details" not in result.data


def test_trio_ocr(conversation):
    import base64
    import io
    import shutil

    from PIL import Image, ImageDraw, ImageFont

    if not shutil.which("tesseract"):
        pytest.skip("local Tesseract required")
    send, model = conversation
    image = Image.new("RGB", (380, 90), "white")
    ImageDraw.Draw(image).text((12, 12), "ANANTA 123", font=ImageFont.load_default(size=42), fill="black")
    buf = io.BytesIO()
    image.save(buf, format="PNG")
    uri = "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode()
    response = send({"language": "eng", "image": uri}, "luna/ocr")
    assert "ANANTA" in response.json["data"]["text"]
    target = response.json["data"]["words"][0]
    assert target["label"] == "ANANTA" and 45 < target["x"] < 125 and 10 < target["y"] < 60
    model.assert_not_called()


@pytest.mark.parametrize("image", ["file:///tmp", "data:image/png;base64,AAAA", 123])
def test_trio_ocr_invalid(conversation, image):
    send, model = conversation
    assert send({"language": "eng", "image": image}, "ananta/ocr").status_code == 400
    model.assert_not_called()


def test_word_coordinates_and_confidence():
    data = routes._ocr_layout(
        b"5\t1\t1\t1\t1\t1\t40\t80\t120\t40\t98.7\tSave\n5\t1\t1\t1\t2\t1\t4\t6\t20\t50\t35\tOther", 2
    )
    assert data["text"] == "Save\nOther"
    assert data["words"] == [{"label": "Save", "line": 1, "x": 50, "y": 50}]
