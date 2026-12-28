"""One local microphone, endpoint detection and offline Whisper per explicit session."""
import asyncio
import base64
import collections
import io
import json
import os
import sys
import subprocess
import threading
import queue
import time
import wave
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.extend([str(HERE), str(HERE / "venv/Lib/site-packages")])


def emit(state, **data):
    print(json.dumps(dict(state=state, **data)), flush=True)


def utterance(chunks):
    import numpy as np
    lead = collections.deque(maxlen=7)
    samples = []
    quiet = loud = 0
    for chunk in chunks:
        rms = float(np.sqrt(np.mean(np.frombuffer(chunk, dtype="<i2").astype("float32")**2)))
        if not samples:
            lead.append(chunk)
            loud = loud + 1 if rms > 390 else 0
            if loud >= 3:
                samples.extend(lead)
            continue
        samples.append(chunk)
        quiet = quiet + 1 if rms < 270 else 0
        if quiet >= 12 or len(samples) >= 500:
            break
    return b"".join(samples)


def listen():
    import sounddevice as sd
    import numpy as np
    rate = int(sd.query_devices(kind="input")["default_samplerate"])
    size = rate // 20
    with sd.RawInputStream(samplerate=rate, channels=1, dtype="int16", blocksize=size) as mic:
        emit("listening")
        raw = utterance(bytes(mic.read(size)[0]) for _ in range(1800))
    if not raw or rate == 16000:
        return raw
    samples = np.frombuffer(raw, dtype="<i2")
    return np.interp(np.arange(0,len(samples),rate/16000), np.arange(len(samples)), samples).astype("<i2").tobytes()


def recognize(model, pcm):
    import numpy as np
    if isinstance(model, tuple):
        from faster_whisper.vad import get_speech_timestamps, VadOptions
        if not get_speech_timestamps(np.frombuffer(pcm,dtype="<i2").astype("float32")/32768,
                                     VadOptions(min_speech_duration_ms=120)):
            return ""
        cli, weights = model
        data = io.BytesIO()
        with wave.open(data, "wb") as w:
            w.setparams((1,2,16000,0,"NONE",""))
            w.writeframes(pcm)
        context = min(1500, max(352, len(pcm)//640+112))
        child = subprocess.run([cli,"-m",weights,"-t","8","-l","de","-nt","-oj","-of","-",
                                "-np","-ac",str(context),"-bs","1","-bo","1","-f","-"],
                               input=data.getvalue(), capture_output=True, check=True, timeout=40,
                               creationflags=subprocess.CREATE_NO_WINDOW)
        parts = json.loads(child.stdout)["transcription"]
        return " ".join(dict.fromkeys(x["text"].strip() for x in parts))[:1400]
    segments, _ = model.transcribe(np.frombuffer(pcm, dtype="<i2").astype("float32")/32768,
                                    language="de", beam_size=1, vad_filter=True,
                                    condition_on_previous_text=False, without_timestamps=True)
    return " ".join(s.text.strip() for s in segments if s.no_speech_prob < .75).strip()[:1400]


def supervise(commands):
    for line in sys.stdin.buffer:
        commands.put(line)
    # The desktop ended, including unexpected termination. Release the audio device.
    os._exit(0)


def render(role, text):
    import numpy as np
    from voice import synthesize
    wav = asyncio.run(synthesize(role, text[:470]))
    with wave.open(io.BytesIO(wav)) as src:
        assert src.getnchannels() == 1 and src.getsampwidth() == 2
        data = np.frombuffer(src.readframes(src.getnframes()), dtype="<i2")
        rate = src.getframerate()
        if rate != 22050:
            data = np.interp(np.arange(0, len(data), rate / 22050), np.arange(len(data)), data).astype("<i2")
        return data[:22050*36].tobytes()


def main(role, test=False):
    from faster_whisper import WhisperModel
    from voice import ROOT, VOICES
    if role not in VOICES:
        raise ValueError()
    os.environ["HF_HUB_OFFLINE"] = "1"
    cli = ROOT / "native/whisper-b5907/Release/whisper-cli.exe"
    weights = ROOT / "native/models/ggml-large-v3-turbo-q5_0.bin"
    model = (cli, weights) if cli.exists() and weights.exists() else WhisperModel(str(ROOT / "models/whisper-large-v3-turbo"), device="cpu",
                         cpu_threads=6, compute_type="int8", local_files_only=True)
    if test:
        import numpy as np
        sample = np.frombuffer(render(role, "Zeige mir ein Atom und erkläre den Kern."), dtype="<i2")
        audio = np.interp(np.arange(0,len(sample),22050/16000),np.arange(len(sample)),sample).astype("<i2").tobytes()
        audio += bytes(32000)
        start = time.monotonic()
        result = recognize(model, utterance(audio[k:k+1600] for k in range(0,len(audio)-1599,1600)))
        emit("test", text=result, seconds=round(time.monotonic()-start,2))
        return
    if sys.argv[2:] == ["--meet"]:
        raw = sys.stdin.buffer.read(320001)
        if not raw or len(raw)>320000 or len(raw)%3200:
            raise ValueError()
        emit("question",text=recognize(model,raw))
        return
    commands = queue.Queue()
    threading.Thread(target=supervise, args=(commands,), daemon=True).start()
    while True:
        pcm = listen()
        if not pcm:
            return
        emit("decode")
        text = recognize(model, pcm)
        if not text:
            continue
        emit("question", text=text)
        reply = json.loads(commands.get(timeout=310))
        if not reply.get("text"):
            continue
        audio = render(role, reply["text"])
        if reply.get("room"):
            emit("pcm", data=base64.b64encode(audio).decode())
            if commands.get(timeout=310).strip() != b"resume":
                return
        else:
            import sounddevice as sd
            emit("playing")
            with sd.RawOutputStream(samplerate=22050, channels=1, dtype="int16") as out:
                out.write(audio)
        time.sleep(.28)


if __name__ == "__main__":
    if sys.argv[2:] == ["--line"]:
        text = sys.stdin.buffer.read(4096).decode("utf8")
        print(base64.b64encode(render(sys.argv[1],text)).decode())
    else:
        main(sys.argv[1], sys.argv[2:] == ["--test"])
