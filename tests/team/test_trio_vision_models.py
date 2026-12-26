import base64
import io

import pytest
from PIL import Image

from desktop.companion.core import handle
from desktop.windows.vision_gpu import CPU_CAP, GPU_MIB, HYBRID_HEADROOM, model_files, select_mode


@pytest.mark.parametrize("profile", ["inkling", "qwen4"])
def test_reserve_and_demand_runner(profile):
    assert select_mode(profile, GPU_MIB[profile], False) == "vulkan"
    assert select_mode(profile, GPU_MIB[profile] - 1, True) == "hybrid"
    assert select_mode(profile, HYBRID_HEADROOM, False) == "hybrid"
    assert select_mode(profile, HYBRID_HEADROOM - 1, True) == "cpu"
    assert select_mode(profile, CPU_CAP[profile], True) == "memory"
    assert select_mode(profile, HYBRID_HEADROOM - 1, False) == "memory"


def test_default_and_files(tmp_path):
    assert select_mode("qwen", 5120, False) == "vulkan"
    assert select_mode("qwen", 4096, True) == "memory"
    model, proj = model_files("nanbeige", tmp_path, tmp_path)
    assert model.name == "Nanbeige4.3-3B-Vision-Q8_0.gguf"
    assert proj.name == "mmproj-Nanbeige4.3-3B-Vision-F32.gguf"
    assert select_mode("nanbeige", 8192, False) == "vulkan"
    assert select_mode("nanbeige", 8191, True) == "memory"
    model, proj = model_files("qwen4", tmp_path, tmp_path)
    assert model.name.endswith("00001-of-00002.gguf")
    assert proj.name == "mmproj-F16.gguf"
    with pytest.raises(ValueError):
        model_files("other", tmp_path, tmp_path)


@pytest.mark.parametrize("gpu", ["qwen", "inkling", "qwen4", "nanbeige"])
def test_firefox_decision_result(gpu):
    data = io.BytesIO()
    Image.new("RGB", (64, 64)).save(data, format="PNG")
    request = dict(
        op="analyse", role="luna", gpu=gpu, image="data:image/png;base64," + base64.b64encode(data.getvalue()).decode()
    )
    calls = []

    def hub(op, role, body):
        calls.append(op)
        if op == "ocr":
            return {"value": "OK"}
        assert body["gpu"] == gpu
        return {"value": "dialog", "mode": "vulkan"}

    reply = handle(request, hub, None)
    assert calls == ["ocr", "vision"]
    assert reply["surface"] == "dialog" and "Radeon" in reply["runtime"]
    calls.clear()
    handle(dict(request, vision=False), hub, None)
    assert calls == ["ocr"]
    with pytest.raises(ValueError):
        handle(dict(request, gpu="unknown"), hub, None)
