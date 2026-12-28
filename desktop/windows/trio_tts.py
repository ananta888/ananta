"""Offline speech for Ananta. Text and raw 22.05 kHz mono samples only cross pipes."""
import sys
import re
from pathlib import Path
from piper import PiperVoice, SynthesisConfig


def speak(text):
    path = Path.home() / "KI-Modelle/Basismodelle/Audio/Piper-Stimmen/de_DE-kerstin-medium.onnx"
    voice = PiperVoice.load(path)
    config = SynthesisConfig(length_scale=1.02, noise_scale=.54, noise_w_scale=.62, volume=.87)
    text = re.sub(r"[#*_~`]", "", text.strip()[:470])
    parts = []
    for chunk in voice.synthesize(text, config):
        if chunk.sample_rate != 22050 or chunk.sample_channels != 1 or chunk.sample_width != 2:
            raise ValueError("voice format")
        parts.extend([chunk.audio_int16_bytes, bytes(5292)])
    if not parts:
        raise ValueError("empty speech")
    return (bytes(8820) + b"".join(parts))


if __name__ == "__main__":
    sys.stdout.buffer.write(speak(sys.stdin.buffer.read(4096).decode("utf8")))
