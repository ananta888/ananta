"""Build the low-memory variant alongside the existing Windows Vulkan runner."""

import os
import shutil
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory


def main():
    root = Path(os.environ["LOCALAPPDATA"]) / "AnantaTrio/vision-vk"
    with TemporaryDirectory(dir=root) as tmp:
        source = Path(tmp) / "src"
        build = Path(tmp) / "build"
        shutil.copytree(root / "src", source, ignore=shutil.ignore_patterns(".git", "build"))
        # File-backed pages must be read on demand. PrefetchVirtualMemory otherwise
        # reads the entire mapped model before the working set limit can help.
        target = source / "src/llama-mmap.cpp"
        text = target.read_text(encoding="utf-8")
        pattern = "if (pPrefetchVirtualMemory) {"
        if text.count(pattern) != 1:
            raise RuntimeError("Review Windows prefetch code in this llama.cpp version")
        target.write_text(text.replace(pattern, "if (false && pPrefetchVirtualMemory) {"), encoding="utf-8")
        subprocess.run(
            [
                "cmake",
                "-G",
                "Ninja",
                "-S",
                str(source),
                "-B",
                str(build),
                "-DCMAKE_BUILD_TYPE=Release",
                "-DGGML_VULKAN=ON",
                "-DGGML_NATIVE=OFF",
                "-DLLAMA_BUILD_TESTS=OFF",
                "-DLLAMA_BUILD_EXAMPLES=OFF",
                "-DLLAMA_BUILD_SERVER=ON",
                "-DLLAMA_CURL=OFF",
                "-DLLAMA_OPENSSL=OFF",
                "-DLLAMA_BUILD_UI=OFF",
                "-DLLAMA_SERVER_WEBUI=OFF",
            ],
            check=True,
        )
        subprocess.run(["cmake", "--build", str(build), "--target", "llama-server", "-j", "4"], check=True)
        dest = root / "demand"
        dest.mkdir(exist_ok=True)
        for file in [*build.glob("bin/*.dll"), build / "bin/llama-server.exe"]:
            shutil.copy2(file, dest / file.name)


if __name__ == "__main__":
    main()
