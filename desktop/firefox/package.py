"""Build the unpacked add-on and a temporary Firefox package from the desktop sprites."""

import base64
import json
import shutil
import sys
import zipfile
from pathlib import Path

here = Path(__file__).resolve().parent
output = Path(sys.argv[1]).resolve()
extension = output / "extension"
extension.mkdir(parents=True, exist_ok=True)
frames = {}
for role in ("Ananta", "Infinity", "Luna"):
    folder = here.parent / "windows/assets" / role
    shutil.copyfile(folder / "idle/00.png", extension / (role.lower() + ".png"))
    frames[role.lower()] = {
        animation: [
            "data:image/png;base64," + base64.b64encode(frame.read_bytes()).decode()
            for frame in sorted((folder / animation).glob("*.png"))
        ]
        for animation in ("idle", "waving")
    }
(extension / "frames.js").write_text("globalThis.trioFrames=" + json.dumps(frames) + ";\n")
with zipfile.ZipFile(output / "AnantaTrio.xpi", "w", zipfile.ZIP_DEFLATED) as z:
    for source in (here / "extension").iterdir():
        shutil.copyfile(source, extension / source.name)
        z.write(source, source.name)
    for name in ("frames.js", "ananta.png", "luna.png", "infinity.png"):
        z.write(extension / name, name)
for source in (here.parent / "companion").glob("*.py"):
    shutil.copyfile(source, output / source.name)
mobile = output / "mobile"
mobile.mkdir(exist_ok=True)
for source in (here.parent / "companion/mobile").iterdir():
    if source.is_file():
        shutil.copyfile(source, mobile / source.name)
for role in frames:
    shutil.copyfile(extension / (role + ".png"), mobile / (role + ".png"))
