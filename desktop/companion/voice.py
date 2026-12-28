"""Local speech for Firefox and WPF. Input/output is JSON over private pipes."""

import asyncio
import gc
import io
import json
import os
import queue
import subprocess
import sys
import threading
import time
import wave
from pathlib import Path

VOICES = {"ananta": "Katja", "luna": "Hedda", "infinity": "Stefan"}
MAX_SECONDS = 45
ROOT = Path.home() / "Projekte/Lokale-KI-Windows"


def local_neural_wav(text):
    result = subprocess.run(
        ["wsl.exe", "-d", "Ubuntu", "--cd", "~", "--exec",
         "./Daten/whisper-decision-data/tts-venv/bin/python", "-I",
         "Projekte/Ananta/ananta/desktop/windows/trio_tts.py"],
        input=text.encode("utf-8"), capture_output=True, check=True, timeout=22,
        creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
    )
    raw = result.stdout
    if not 4410 <= len(raw) <= 22050 * 90 * 2 or len(raw) % 2:
        raise ValueError("invalid speech samples")
    buf = io.BytesIO()
    with wave.open(buf, "wb") as out:
        out.setparams((1, 2, 22050, 0, "NONE", ""))
        out.writeframes(raw)
    return buf.getvalue()


async def synthesize(role, text):
    if role == "ananta" and sys.platform == "win32":
        try:
            return await asyncio.to_thread(local_neural_wav, text)
        except (OSError, ValueError, subprocess.SubprocessError):
            pass  # Keep the built-in Windows voice available without WSL.

    from winrt.windows.media.speechsynthesis import SpeechSynthesizer
    from winrt.windows.storage.streams import DataReader

    engine = SpeechSynthesizer()
    german = [v for v in SpeechSynthesizer.all_voices if v.language.lower().startswith("de-")]
    engine.voice = next((v for v in german if VOICES[role] in v.display_name), german[0])
    stream = await engine.synthesize_text_to_stream_async(text)
    reader = DataReader(stream.get_input_stream_at(0))
    size = await reader.load_async(stream.size)
    data = bytearray(size)
    reader.read_bytes(data)
    return bytes(data)


def transcribe(wav):
    # Runs in the existing offline faster-whisper environment.
    from faster_whisper import WhisperModel

    model = WhisperModel(
        str(ROOT / "models/whisper-large-v3-turbo"),
        device="cpu",
        compute_type="int8",
        cpu_threads=4,
        local_files_only=True,
    )
    segments, _ = model.transcribe(
        io.BytesIO(wav),
        language="de",
        beam_size=3,
        vad_filter=True,
        vad_parameters={"min_silence_duration_ms": 500},
        condition_on_previous_text=False,
    )
    return " ".join(segment.text.strip() for segment in segments).strip()[:4000]


def recognize(data, cancel):
    with subprocess.Popen(
        [str(ROOT / ".venv/Scripts/python.exe"), "-I", __file__, "--decode"],
        creationflags=subprocess.CREATE_NO_WINDOW,
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.DEVNULL,
        env=dict(os.environ, HF_HUB_OFFLINE="1"),
    ) as child:
        deadline = time.monotonic() + 95
        try:
            while not cancel.is_set() and time.monotonic() < deadline:
                try:
                    output = child.communicate(data, timeout=0.25)[0]
                    if child.returncode:
                        raise RuntimeError()
                    return json.loads(output)
                except subprocess.TimeoutExpired:
                    data = None
        finally:
            if child.poll() is None:
                child.kill()
    raise RuntimeError()


def record(events, finish, cancel):
    import sounddevice as sd

    rate = int(sd.query_devices(kind="input")["default_samplerate"])
    block = rate // 20
    buf = io.BytesIO()
    with wave.open(buf, "wb") as file:
        file.setparams((1, 2, rate, 0, "NONE", ""))
        with sd.RawInputStream(samplerate=rate, channels=1, dtype="int16", blocksize=block) as mic:
            events.put(("recording", None))
            for _ in range(MAX_SECONDS * 20):
                if finish.is_set() or cancel.is_set():
                    break
                chunk, _ = mic.read(block)
                file.writeframesraw(bytes(chunk))
    if cancel.is_set() or buf.tell() < rate // 2:
        return ""
    events.put(("decoding", None))
    return recognize(buf.getvalue(), cancel)


def speak(role, text, cancel):
    import re

    import sounddevice as sd

    # Short chunks keep playback interruptible even for long answers.
    for line in re.findall(r".{1,420}(?:\s+|$)|.{1,420}", text.replace("\n", " ")):
        if cancel.is_set():
            break
        if not line.strip():
            continue
        audio = asyncio.run(synthesize(role, line.strip()))
        with wave.open(io.BytesIO(audio), "rb") as wav:
            if wav.getsampwidth() != 2:
                raise ValueError()
            with sd.RawOutputStream(samplerate=wav.getframerate(), channels=wav.getnchannels(), dtype="int16") as out:
                while not cancel.is_set() and (chunk := wav.readframes(1024)):
                    out.write(chunk)
    return ""


def window(role, op, text):
    import ctypes

    kernel = ctypes.WinDLL("kernel32", use_last_error=True)
    kernel.CreateMutexW.restype = ctypes.c_void_p
    handle = kernel.CreateMutexW(None, False, "Local\\AnantaTrioVoice")
    try:
        if not handle or ctypes.get_last_error() == 183:
            return {"error": "Sprachfenster bereits offen."}
        return dialogue(role, op, text)
    finally:
        if handle:
            kernel.CloseHandle(ctypes.c_void_p(handle))
        # Finalize Tcl objects on the UI thread before another speech worker starts.
        gc.collect()


def dialogue(role, op, text):
    import ctypes
    import tkinter as tk

    ctypes.windll.user32.SetProcessDPIAware()
    events = queue.Queue()
    finish, cancel = threading.Event(), threading.Event()
    result = {"value": ""}
    root = tk.Tk()
    root.title(role.capitalize() + " · Sprache")
    root.attributes("-topmost", True)
    root.resizable(False, False)
    root.configure(bg="#0d222c", padx=16, pady=12)
    root.geometry("+%d+%d" % (max(0, (root.winfo_screenwidth() - 360) // 2), max(0, root.winfo_screenheight() - 245)))
    tk.Label(
        root,
        text=role.capitalize() + "   ·   " + ("Whisper" if op == "record" else VOICES[role]),
        bg="#0d222c",
        fg="#72ebba",
        font=("Segoe UI", 12, "bold"),
    ).pack()
    label = tk.Label(
        root,
        text="Mikrofon startet …" if op == "record" else "Antwort wird vorgelesen …",
        width=35,
        bg="#0d222c",
        fg="white",
        font=("Segoe UI", 11),
    )
    label.pack(pady=8)

    def accept():
        finish.set()
        done.configure(state="disabled")

    def stop():
        cancel.set()
        label.configure(text="Wird beendet …")

    done = tk.Button(
        root, text="Übernehmen", command=accept, bg="#72ebba", relief="flat", padx=12, pady=6, state="disabled"
    )
    if op == "record":
        done.pack(side="left", padx=5)
    tk.Button(
        root,
        text="Abbrechen" if op == "record" else "Stopp",
        command=stop,
        bg="#d3eae6",
        relief="flat",
        padx=12,
        pady=6,
    ).pack(side="right", padx=5)
    root.protocol("WM_DELETE_WINDOW", stop)
    root.bind("<Escape>", lambda e: stop())

    def work():
        try:
            data = record(events, finish, cancel) if op == "record" else speak(role, text, cancel)
            events.put(("result", data))
        except Exception:
            events.put(("failed", None))

    started = None

    def update():
        nonlocal started
        while not events.empty():
            kind, value = events.get()
            if kind == "recording":
                started = time.monotonic()
                done.configure(state="normal")
            elif kind == "decoding":
                started = None
                done.configure(state="disabled")
                label.configure(text="Whisper erkennt den Text …")
            else:
                if not cancel.is_set():
                    if kind == "failed":
                        result["error"] = (
                            "Mikrofon oder lokales Sprachmodell prüfen."
                            if op == "record"
                            else "Stimme oder Wiedergabegerät prüfen."
                        )
                    elif op == "record" and not value:
                        result["error"] = "Keine Sprache erkannt."
                    else:
                        result["value"] = value
                root.destroy()
                return
        if started and not cancel.is_set():
            label.configure(text=f"●  Aufnahme   {int(time.monotonic() - started)} / {MAX_SECONDS} s", fg="#ffb5a4")
        root.after(80, update)

    def launch():
        threading.Thread(target=work, daemon=True).start()
        update()

    root.after(150, launch)
    root.mainloop()
    return result


def request(data):
    role = data.get("role")
    op = data.get("op")
    text = data.get("text", "")
    if role not in VOICES or op not in ("record", "speak") or not isinstance(text, str) or len(text) > 4000:
        raise ValueError()
    if op == "speak" and not text.strip():
        return {"error": "Noch keine Antwort vorhanden."}
    return window(role, op, text)


if __name__ == "__main__":
    if "--decode" in sys.argv:
        print(json.dumps(transcribe(sys.stdin.buffer.read(20000000))))
    else:
        print(json.dumps(request(json.loads(sys.stdin.buffer.read(65536).decode("utf-8-sig")))))
