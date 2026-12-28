import base64
import io
import queue
import sys
import threading
import wave
from types import SimpleNamespace

import pytest

from desktop.companion import mobile_session, voice


def test_record_stops_offline(monkeypatch):
    finish = threading.Event()
    closed = []

    class Stream:
        def __init__(self, **kw):
            assert kw["channels"] == 1
            self.n = 0

        def __enter__(self):
            return self

        def __exit__(self, *args):
            closed.append(True)

        def read(self, n):
            self.n += 1
            if self.n == 12:
                finish.set()
            return bytes(2 * n), False

    def decode(data, cancel):
        assert closed and not cancel.is_set()
        with wave.open(io.BytesIO(data)) as wav:
            assert wav.getframerate() == 16000 and wav.getnframes() == 9600
        return "Diktat"

    monkeypatch.setitem(
        sys.modules,
        "sounddevice",
        SimpleNamespace(RawInputStream=Stream, query_devices=lambda kind: {"default_samplerate": 16000}),
    )
    monkeypatch.setattr(voice, "recognize", decode)
    events = queue.Queue()
    assert voice.record(events, finish, threading.Event()) == "Diktat"
    assert events.get()[0] == "recording" and events.get()[0] == "decoding"
    cancelled = threading.Event()
    cancelled.set()
    assert voice.record(events, threading.Event(), cancelled) == ""


def test_reject_invalid_actions():
    with pytest.raises(ValueError):
        voice.request({"op": "record", "role": "other"})
    with pytest.raises(ValueError):
        voice.request({"op": "speak", "role": "ananta", "text": "a" * 4001})
    assert voice.request({"op": "speak", "role": "luna", "text": " "}).get("error")
    assert len(set(voice.VOICES.values())) == 3


def test_paired_phone_voice(monkeypatch):
    pair = mobile_session.Pair("100.64.0.1:9486", "100.64.0.2")
    client = mobile_session.app_for(pair, None, None).test_client()
    headers = {
        "Origin": "http://" + pair.address,
        "X-Forwarded-For": pair.phone,
        "X-Forwarded-Host": pair.address,
        "X-Forwarded-Proto": "http",
        "Authorization": "Bearer " + pair.pin,
    }

    def send(**params):
        return client.post("/voice", headers=headers, json={"role": "ananta", **params})

    assert send(op="read", text="Test").status_code == 401
    token = client.post("/api", headers=headers, json={"op": "pair"}).json["token"]
    headers["Authorization"] = "Bearer " + token

    async def speak(role, text):
        assert role == "ananta" and text == "Test"
        return b"wave"

    monkeypatch.setattr(mobile_session, "synthesize", speak)
    monkeypatch.setattr(mobile_session, "recognize", lambda data, cancel: "Erkannt" if data.startswith(b"RIFF") else "")
    assert send(op="dictate", pcm="!!!").status_code == 400
    assert send(op="dictate", pcm=base64.b64encode(bytes(16000)).decode()).json == {"text": "Erkannt"}
    assert send(op="read", text="Test").data == b"wave"
    pair.stop()
    assert send(op="read", text="Test").status_code == 401


def test_kerstin_pcm_wrapper(monkeypatch):
    def run(args, **kw):
        assert kw["input"] == "Grüße".encode()
        assert "Grüße" not in args and kw["check"]
        return SimpleNamespace(stdout=bytes(44100))

    monkeypatch.setattr(voice.subprocess, "run", run)
    with wave.open(io.BytesIO(voice.local_neural_wav("Grüße"))) as wav:
        assert wav.getparams()[:4] == (1, 2, 22050, 22050)


@pytest.mark.parametrize("data", [b"", bytes(4411)])
def test_kerstin_invalid_audio(monkeypatch, data):
    monkeypatch.setattr(voice.subprocess, "run", lambda *a, **k: SimpleNamespace(stdout=data))
    with pytest.raises(ValueError):
        voice.local_neural_wav("Hallo")
