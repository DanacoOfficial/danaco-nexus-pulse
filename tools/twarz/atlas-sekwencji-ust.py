"""Atlas sekwencji klatek ust (kolejne klatki wypowiedzi z LivePortrait) do odtwarzania w czasie."""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

name = sys.argv[1]
mouth_c = {"man": (688.5, 555.0), "woman": (691.0, 529.5)}[name]
W, H = 1344, 768
MW, MH = 360, 230
mx0 = int(round(mouth_c[0] - MW / 2))
my0 = int(round(mouth_c[1] - 100))
base = Image.open(f"base-{name}.png").convert("RGB")


def match(im, ref, ring=24):
    a = np.asarray(im, dtype=np.float32)
    r = np.asarray(ref, dtype=np.float32)
    m = np.zeros(a.shape[:2], dtype=bool)
    m[:ring, :] = True
    m[-ring:, :] = True
    m[:, :ring] = True
    m[:, -ring:] = True
    out = a.copy()
    for c in range(3):
        ma, sa = a[..., c][m].mean(), a[..., c][m].std() + 1e-3
        mr, sr = r[..., c][m].mean(), r[..., c][m].std() + 1e-3
        out[..., c] = (a[..., c] - ma) / sa * sr + mr
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))


frames = sorted(Path(f"fr-lip-{name}").glob("f*.png"))
start, step, count = 8, 2, 48
cols, rows = 8, 6
atlas = Image.new("RGB", (cols * MW, rows * MH))
for i in range(count):
    f = frames[min(start + i * step, len(frames) - 1)]
    im = Image.open(f).convert("RGB").resize((W, H), Image.LANCZOS).crop((mx0, my0, mx0 + MW, my0 + MH))
    im = match(im, base.crop((mx0, my0, mx0 + MW, my0 + MH)))
    atlas.paste(im, ((i % cols) * MW, (i // cols) * MH))
atlas.save(f"atlas-seq-{name}.webp", quality=86)
print("ok", name, atlas.size)
