"""Iteracja 12 (korona wlosow z odbicia): iteracja 11: postac pomniejszona (miejsce nad glowa), plynne zanikanie wlosow u gory, osobne tlo."""
import sys

import numpy as np
from PIL import Image, ImageFilter

name = sys.argv[1]
scale = float(sys.argv[2]) if len(sys.argv) > 2 else 0.80

W, H = 2688, 1536
head = Image.open(f"up/neuron10-{name}-x4.png").convert("RGB").resize((W, H), Image.LANCZOS)
alpha = Image.open(f"alfa-final-{name}.png").convert("L").resize((W, H), Image.BICUBIC)
bg = Image.open(f"bgout/{name}.png").convert("RGB").resize((W, H), Image.LANCZOS)
hole = Image.open(f"alfa-szer-{name}.png").convert("L").resize((W, H), Image.BICUBIC)
hole = hole.point(lambda v: 255 if v > 100 else 0).filter(ImageFilter.MaxFilter(51)).filter(ImageFilter.GaussianBlur(28))
m = np.asarray(hole, dtype=np.float32)[..., None] / 255.0
bg_arr0 = np.asarray(bg, dtype=np.float32)
shifted = np.roll(bg_arr0, -int(0.36 * W), axis=1)
bg = Image.fromarray(np.clip(bg_arr0 * (1 - m) + shifted * m, 0, 255).astype(np.uint8))
bg.save(f"tlo-{name}-pelne.png")

sw, sh = int(W * scale), int(H * scale)
head_s = head.resize((sw, sh), Image.LANCZOS)
alpha_s = alpha.resize((sw, sh), Image.BICUBIC)
x0 = (W - sw) // 2
y0 = H - sh

canvas = Image.new("RGB", (W, H), (0, 0, 0))
canvas.paste(head_s, (x0, y0))
a_canvas = Image.new("L", (W, H), 0)
a_canvas.paste(alpha_s, (x0, y0))

a = np.asarray(a_canvas, dtype=np.float32) / 255.0
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
cx = W / 2.0
row = a[y0 + 12]
cols = np.where(row > 0.5)[0]
x_l, x_r = (cols.min(), cols.max()) if len(cols) else (int(0.3 * W), int(0.7 * W))
hw = (x_r - x_l) / 2.0
cx = (x_l + x_r) / 2.0
hc = int(min(y0 - 6, 0.78 * hw))
arr = np.asarray(canvas, dtype=np.float32).copy()
mirror = arr[y0 + 1 : y0 + 1 + hc][::-1]
mirror = np.asarray(Image.fromarray(mirror.astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.2)), dtype=np.float32)
ty = (yy - y0) / float(hc)
ell = np.clip(1.0 - (((xx - cx) / hw) ** 2 + ty ** 2), 0.0, 1.0)
crown = np.clip(ell * 7.0, 0.0, 1.0)
crown = crown * crown * (3 - 2 * crown)
crown_mask = crown * (yy < y0 + 4)
arr[y0 - hc : y0] = mirror
shade_top = np.clip(1.0 - 0.45 * np.clip(-ty, 0, 1) ** 2, 0.0, 1.0)
arr = np.where((yy < y0)[..., None], arr * shade_top[..., None], arr)
a_final = np.maximum(a, crown_mask)
a_final = np.where(yy < y0, crown_mask, a_final)
canvas = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))
mult = np.ones_like(a)

dark = np.array([8.0, 10.0, 18.0], dtype=np.float32)
head_arr = np.asarray(canvas, dtype=np.float32)
shade = np.ones_like(mult)[..., None]
head_arr = dark * (1 - shade) + head_arr * shade
bg_arr = np.asarray(bg, dtype=np.float32)
out = bg_arr * (1 - a_final[..., None]) + head_arr * a_final[..., None]

Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(f"neuron12-{name}.png")
Image.fromarray(np.clip(a_final * 255, 0, 255).astype(np.uint8)).resize((1344, 768), Image.LANCZOS).save(f"alfa12-{name}.png")
print("ok", name, x0, y0)
