"""Register this user's Firefox Native Messaging host for this extension only."""

import json
import os
import shlex
import shutil
import sys
from pathlib import Path

name = "local.ananta.trio"
win = sys.platform == "win32"
if not win and sys.platform != "darwin":
    raise SystemExit("Windows oder macOS erforderlich")
source = Path(__file__).resolve().parent
home = Path.home()
folder = (
    Path(os.environ["LOCALAPPDATA"]) / "AnantaTrio/firefox" if win else home / "Library/Application Support/AnantaTrio"
)
folder.mkdir(parents=True, exist_ok=True, mode=0o700)
for filename in ("host.py", "devices.py", "core.py", "voice.py", "live_voice.py", "desktop_link.py"):
    if source != folder:
        shutil.copyfile(source / filename, folder / filename)
launcher = folder / ("launch.bat" if win else "launch")
if win:
    launcher.write_text(f'@echo off\n"{sys.executable}" -E -s "{folder / "host.py"}"\n', encoding="mbcs")
    manifests = folder
else:
    launcher.write_text("#!/bin/sh\nexec " + shlex.join([sys.executable, "-E", "-s", str(folder / "host.py")]) + "\n")
    launcher.chmod(0o700)
    manifests = home / "Library/Application Support/Mozilla/NativeMessagingHosts"
    manifests.mkdir(parents=True, exist_ok=True)
manifest = manifests / (name + ".json")
manifest.write_text(
    json.dumps(
        {
            "name": name,
            "description": "Ananta Trio",
            "type": "stdio",
            "path": str(launcher),
            "allowed_extensions": ["trio@ananta.local"],
        },
        indent=2,
    )
)
if win:
    import winreg

    with winreg.CreateKey(winreg.HKEY_CURRENT_USER, "Software\\Mozilla\\NativeMessagingHosts\\" + name) as key:
        winreg.SetValueEx(key, "", 0, winreg.REG_SZ, str(manifest))
print(manifest)
