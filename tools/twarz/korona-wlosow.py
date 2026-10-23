"""Iteracja 14: prawdziwa korona wlosow z inpaintingu (ip-man.png) zamiast syntetycznej elipsy; geometria twarzy bez zmian."""
import numpy as np
from PIL import Image, ImageFilter
from rembg import new_session, remove

name = "man"
W, H = 2688, 1536
SCALE = 0.80
X0, SEAM, NEW = 322, 220, 220  # polozenie wycinka w neuron10, wiersz oryginalnego czubka w ip, wysokosc dodanego pasa (1x)
CC = 0.14 / 204.0  # kompresja pionowa korony, by zmiescic sie w zapasie nad kadrem
F0, F1 = 60, 140  # miekkie przejscie ip -> oryginal (wiersze oryginalu, 1x)

ip = Image.open("ip-man.png").convert("RGB").resize((700, 640), Image.LANCZOS)
ipa = np.asarray(ip, dtype=np.float32)
sess = new_session("isnet-general-use")
ip_alpha = np.asarray(remove(ip, session=sess, only_mask=True), dtype=np.float32)

rows = NEW + F1  # wiersze ext 1x: 0..NEW-1 nad oryginalem, potem do F1 pod czubkiem oryginalu
ye = np.arange(rows, dtype=np.float32)
e_out = (NEW - ye)  # odleglosc nad czubkiem oryginalu (ujemna = pod)
e_src = np.where(e_out > 0, (1 - np.sqrt(np.maximum(1 - 4 * CC * np.clip(e_out, 0, None), 0.0))) / (2 * CC), e_out)
e_src = np.where(e_out > 1 / (2 * CC) * 0 + 186.0, 220.0 - 0.0, e_src)
r = np.clip(SEAM - e_src, 0, 639)
r0 = np.floor(r).astype(int)
r1 = np.minimum(r0 + 1, 639)
fr = (r - r0)[:, None, None]
ext_rgb = ipa[r0] * (1 - fr) + ipa[r1] * fr
fa = (r - r0)[:, None]
ext_a = ip_alpha[r0] * (1 - fa) + ip_alpha[r1] * fa

head = Image.open("up/neuron10-man-x4.png").convert("RGB").resize((W, H), Image.LANCZOS)
head_a = np.asarray(head, dtype=np.float32)
alpha0 = np.asarray(Image.open("alfa-final-man.png").convert("L").resize((W, H), Image.BICUBIC), dtype=np.float32)

# pas ip (1x, 700 szeroki) -> 2x, wstawiony w kolumny X0*2.. ; poza pasem kopiujemy brzeg
strip = Image.fromarray(np.clip(ext_rgb, 0, 255).astype(np.uint8)).resize((1400, rows * 2), Image.LANCZOS)
strip = strip.filter(ImageFilter.UnsharpMask(radius=1.6, percent=40, threshold=2))
strip_a = Image.fromarray(np.clip(ext_a, 0, 255).astype(np.uint8)).resize((1400, rows * 2), Image.BICUBIC)
S = np.asarray(strip, dtype=np.float32)
SA = np.asarray(strip_a, dtype=np.float32)

EH = H + NEW * 2
ext_h = np.zeros((EH, W, 3), dtype=np.float32)
ext_ha = np.zeros((EH, W), dtype=np.float32)
ext_h[NEW * 2 :] = head_a
ext_ha[NEW * 2 :] = alpha0
# tlo poza pasem: kolor brzegowy pasa
left = np.repeat(S[:, :1, :], X0 * 2, axis=1)
right = np.repeat(S[:, -1:, :], W - X0 * 2 - 1400, axis=1)
full = np.concatenate([left, S, right], axis=1)
fulla = np.concatenate([np.zeros((rows * 2, X0 * 2), np.float32), SA, np.zeros((rows * 2, W - X0 * 2 - 1400), np.float32)], axis=1)
y = np.arange(rows * 2, dtype=np.float32)
t = np.clip((y - (NEW + F0) * 2) / ((F1 - F0) * 2), 0, 1)
w = (1 - t * t * (3 - 2 * t))[:, None]
seg = slice(0, rows * 2)
ext_h[seg] = full * w[..., None] + ext_h[seg] * (1 - w[..., None])
ext_ha[seg] = fulla * w + ext_ha[seg] * (1 - w)
ext_ha = np.asarray(Image.fromarray(np.clip(ext_ha, 0, 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8)), dtype=np.float32)

Image.fromarray(np.clip(ext_h, 0, 255).astype(np.uint8)).save("ext14-man.png")
Image.fromarray(ext_ha.astype(np.uint8)).save("ext14-alfa-man.png")

# kompozycja jak w iteracji 12, ale z pasem korony; oryginalna czesc zachowuje polozenie (y0 = H - sh)
sw, sh = int(W * SCALE), int(H * SCALE)
y0 = H - sh
shw, shh = sw, int(EH * SCALE)
yy0 = y0 - int(NEW * 2 * SCALE)
head_s = Image.fromarray(np.clip(ext_h, 0, 255).astype(np.uint8)).resize((shw, shh), Image.LANCZOS)
alpha_s = Image.fromarray(ext_ha.astype(np.uint8)).resize((shw, shh), Image.BICUBIC)
x0 = (W - sw) // 2
canvas = Image.new("RGB", (W, H), (0, 0, 0))
canvas.paste(head_s, (x0, yy0))
a_canvas = Image.new("L", (W, H), 0)
a_canvas.paste(alpha_s, (x0, yy0))

bg = np.asarray(Image.open("tlo-man-pelne.png").convert("RGB").resize((W, H), Image.LANCZOS), dtype=np.float32)
a = np.asarray(a_canvas, dtype=np.float32)[..., None] / 255.0
out = bg * (1 - a) + np.asarray(canvas, dtype=np.float32) * a
Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save("neuron14-man.png")
Image.fromarray(np.clip(a[..., 0] * 255, 0, 255).astype(np.uint8)).resize((1344, 768), Image.LANCZOS).save("alfa14-man.png")
top = np.where(a[..., 0] > 0.5)[0].min()
print("ok", x0, yy0, "czubek wlosow y=", int(top))
