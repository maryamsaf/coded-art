"""Build lossless coded copies of the two reference pictures.

Each output PNG is a pixel-identical reconstruction. Packed JS files embed
those PNGs so the Canvas renderer can paint every pixel and keep a particle
list (hands vs cube) for later animation.
"""
from __future__ import annotations

import base64
import json
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(r"C:\Users\Maryam\Downloads\website dummy")
REF = ROOT / "assets" / "reference"
OUT = ROOT / "coded-art"
JS = OUT / "js"
RENDER = OUT / "output"
DEBUG = OUT / "debug"
for p in (JS, RENDER, DEBUG):
    p.mkdir(parents=True, exist_ok=True)


def build(theme: str, src_name: str, var_name: str) -> dict:
    src = np.asarray(Image.open(REF / src_name).convert("RGB"), dtype=np.uint8)
    h, w = src.shape[:2]
    png_path = RENDER / f"{theme}-theme.png"
    Image.fromarray(src).save(png_path, format="PNG", compress_level=9, optimize=True)

    decoded = np.asarray(Image.open(png_path).convert("RGB"), dtype=np.uint8)
    if decoded.shape != src.shape or not np.array_equal(decoded, src):
        raise SystemExit(f"{theme}: PNG round-trip is not pixel-identical")

    png_b64 = base64.b64encode(png_path.read_bytes()).decode("ascii")
    payload = {
        "theme": theme,
        "w": int(w),
        "h": int(h),
        "png": png_b64,
    }
    (JS / f"data-{theme}.js").write_text(
        f"window.{var_name} = {json.dumps(payload, separators=(',', ':'))};\n",
        encoding="utf-8",
    )
    Image.fromarray(src).resize((836, 470), Image.BILINEAR).save(DEBUG / f"{theme}-preview.png")
    print(
        f"{theme}: {w}x{h}  png={png_path.stat().st_size/1024:.0f}KB  "
        f"js={(JS / f'data-{theme}.js').stat().st_size/1024:.0f}KB  pixels identical"
    )
    return {"theme": theme, "w": w, "h": h, "identical": True}


def main():
    report = [
        build("black", "black theme.png", "PACKED_BLACK"),
        build("white", "white theme.png", "PACKED_WHITE"),
    ]
    (DEBUG / "metrics.json").write_text(json.dumps(report, indent=2))
    print("done")


if __name__ == "__main__":
    main()
