#!/bin/sh
# Install local dependencies only. Never transfer scanner input.
set -eu
umask 077
root="$HOME/.local/share/ananta-ocr"
mkdir -p "$root"
model=$(mktemp "$root/latin.XXXXXXXX")
trap 'rm -f -- "$model"' EXIT
curl --proto '=https' --proto-redir '=https' -fLsS --max-time 180 \
  https://www.modelscope.cn/models/RapidAI/RapidOCR/resolve/v3.10.0/onnx/PP-OCRv5/rec/latin_PP-OCRv5_rec_mobile.onnx -o "$model"
printf '%s  %s\n' b20bd37c168a570f583afbc8cd7925603890efbcdc000a59e22c269d160b5f5a "$model" | sha256sum -c -
python3 -m venv "$root/env"
"$root/env/bin/python" -m pip install --only-binary=:all: \
  opencv-python-headless==5.1.0.95 numpy==2.6.0 pillow==13.0.0 onnxruntime==1.32.0
"$root/env/bin/python" - "$model" <<'PY'
import sys
import cv2
import onnxruntime as rt
from PIL import Image
model = rt.InferenceSession(sys.argv[1], providers=['CPUExecutionProvider'])
assert len(model.get_modelmeta().custom_metadata_map['character'].splitlines()) == 502
PY
mv -- "$model" "$root/latin.onnx"
