import base64
import io

import pytest
from PIL import Image

from desktop.companion.core import handle
from desktop.windows.vision_gpu import (
    CPU_CAP,
    GPU_MIB,
    HYBRID_HEADROOM,
    cache_budget_mib,
    model_files,
    read_metrics,
    select_mode,
    working_set_mib,
)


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


@pytest.mark.parametrize("profile", ["qwen4", "inkling"])
def test_hybrid_budget_tracks_memory_without_consuming_the_reserve(profile):
    assert cache_budget_mib(profile, HYBRID_HEADROOM - 1) == 0
    assert cache_budget_mib(profile, HYBRID_HEADROOM) == 512
    assert cache_budget_mib(profile, HYBRID_HEADROOM + 4096) == 2560
    assert cache_budget_mib(profile, GPU_MIB[profile] - 1) == 4096
    assert cache_budget_mib(profile, GPU_MIB[profile]) == 0
    assert cache_budget_mib("qwen", 15000) == 0
    for extra in range(0, 10000, 127):
        value = cache_budget_mib(profile, HYBRID_HEADROOM + extra)
        assert 512 <= value <= min(4096, 512 + extra // 2)
        assert value % 256 == 0


def test_runtime_only_exposes_numeric_metrics_and_encoder():
    metrics = {}
    read_metrics(
        io.BytesIO(
            b"secret prompt\nTRIO_STATS nonsense\nTRIO_PREFETCH active\n"
            b"I mtmd_backends: using Vulkan0 backend\nTRIO_STATS 100 48 9 6\n"
            b"TRIO_STATS 4 2 3 invalid\n"
        ),
        metrics,
    )
    assert metrics == dict(hits=100, misses=48, prefetched=9, predicted_hits=6, prefetch=True, image_encoder="vulkan")
    read_metrics(io.BytesIO(b"mtmd_backends: using CPU backend\n"), metrics)
    assert metrics["image_encoder"] == "cpu"


def test_working_set_reserves_transient_headroom():
    assert working_set_mib("cpu", "inkling", 0) == 3584
    assert working_set_mib("vulkan", "qwen", 0) == 0
    for extra in range(0, 10000, 127):
        cache = cache_budget_mib("inkling", HYBRID_HEADROOM + extra)
        cap = working_set_mib("hybrid", "inkling", cache)
        assert cap >= 4096
        assert cap - 4096 + cache - 512 <= extra * 3 / 4
