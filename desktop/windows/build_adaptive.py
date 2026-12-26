"""Rebuild two translation units against the existing release Ninja build.

Run in an x64 MSVC developer shell. The original source and binaries stay intact.
"""

import hashlib
import os
import shutil
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

DIGESTS = {
    "llama-moe-cache.cpp": "25842076aea66a13f0b42d02739f9e70dbf5a838662d177ed730131ff72e3a71",
    "llama-mmap.cpp": "681e6065c7d291536a22b257f2c0c128eed4c06c3c522937e36e473f1c39ea9b",
}


def replace_once(text, before, after):
    if text.count(before) != 1:
        raise RuntimeError(f"Unexpected llama.cpp layout: {before}")
    return text.replace(before, after)


def patch(source):
    text = source.read_text(encoding="utf-8")
    if hashlib.sha256(text.encode()).hexdigest() != DIGESTS[source.name]:
        raise RuntimeError(f"Review changes in {source.name} before building")
    if source.name == "llama-mmap.cpp":
        # Do not page the entire model in before demand routing takes effect.
        return replace_once(text, "if (pPrefetchVirtualMemory) {", "if (false && pPrefetchVirtualMemory) {")
    hook = Path(__file__).with_name("expert_prefetch.inc").read_text(encoding="utf-8")
    text = replace_once(text, "    stats stats_copy;", hook + "\n    stats stats_copy;")
    return replace_once(
        text,
        "        st.bytes  += bytes;",
        "        st.bytes  += bytes;\n        forecast_next(backend, il, n_tokens);",
    )


def main():
    root = Path(os.environ["LOCALAPPDATA"]) / "AnantaTrio/vision-vk"
    build = root / "build"
    cache = (build / "CMakeCache.txt").read_text(encoding="utf-8")
    ninja = next(line.split("=", 1)[1] for line in cache.splitlines() if line.startswith("CMAKE_MAKE_PROGRAM:"))
    commands = subprocess.check_output([ninja, "-t", "commands", "bin/llama.dll"], cwd=build, text=True).splitlines()
    link = next(line for line in commands if "/out:bin\\llama.dll " in line)
    # Use the link.exe portion only, without invoking the Ninja shell wrapper.
    link = link.split(" -- ", 1)[1].split(" && ", 1)[0]
    with TemporaryDirectory(dir=build) as temp:
        stage = Path(temp)
        for file in DIGESTS:
            source = root / "src/src" / file
            (stage / file).write_text(patch(source), encoding="utf-8")
            obj = "src\\CMakeFiles\\llama.dir\\" + file + ".obj"
            command = next(line for line in commands if "/Fo" + obj in line)
            new_obj = str(Path(stage.name) / (file + ".obj"))
            command = replace_once(command, str(source), str(Path(stage.name) / file))
            command = replace_once(command, obj, new_obj).replace("/showIncludes", "")
            subprocess.run(command, cwd=build, check=True)
            link = replace_once(link, obj, new_obj)
        for dest in ("bin\\llama.dll", "src\\llama.lib", "bin\\llama.pdb"):
            link = replace_once(link, dest, str(Path(stage.name) / Path(dest).name))
        subprocess.run(link, cwd=build, check=True)
        dest = root / "adaptive"
        dest.mkdir(exist_ok=True)
        for path in [*build.glob("bin/*.dll"), build / "bin/llama-server.exe"]:
            shutil.copy2(stage / path.name if path.name == "llama.dll" else path, dest / path.name)


if __name__ == "__main__":
    main()
