"""Mapa przeplywu swiatla po obwodach: R = odleglosc wzdluz sladu od zrodla (px/6), G = maska sladu, B = maska postaci."""
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from skimage.graph import MCP_Geometric

src, alpha_path, dst = sys.argv[1], sys.argv[2], sys.argv[3]
img = np.asarray(Image.open(src).convert("RGB")).astype(np.float32) / 255.0
alpha = np.asarray(Image.open(alpha_path).convert("L")).astype(np.float32) / 255.0
r, g, b = img[..., 0], img[..., 1], img[..., 2]

mx = np.maximum(np.maximum(r, g), b)
mn = np.minimum(np.minimum(r, g), b)
sat = (mx - mn) / np.maximum(mx, 1e-3)
orange = (r > 0.30) & (sat > 0.60) & ((r - b) > 0.20) & (g < 0.80 * r)
cyan = (b > 0.38) & (sat > 0.45) & ((b - r) > 0.18) & (g > 0.25)
trace = orange | cyan
trace[200:620, 535:795] = False
from skimage.morphology import disk
thick = ndi.binary_opening(trace, structure=disk(3))
trace = trace & ~thick
trace = ndi.binary_closing(trace, structure=np.ones((3, 3)), iterations=2)

labels, count = ndi.label(trace, structure=np.ones((3, 3)))
sizes = ndi.sum(trace, labels, index=np.arange(1, count + 1))
keep = np.zeros(count + 1, dtype=bool)
keep[1:] = sizes >= 60
trace = keep[labels]
labels, count = ndi.label(trace, structure=np.ones((3, 3)))

costs = np.where(trace, 1.0, np.inf)
starts = []
for i in range(1, count + 1):
    ys, xs = np.nonzero(labels == i)
    k = int(np.argmin(ys))
    starts.append((int(ys[k]), int(xs[k])))
mcp = MCP_Geometric(costs, fully_connected=True)
dist, _ = mcp.find_costs(starts)
dist = np.where(np.isfinite(dist), dist, 0.0)

near = ndi.grey_dilation(dist * trace, size=(7, 7))
dist_out = np.where(trace, dist, near)
mask_out = ndi.grey_dilation(trace.astype(np.float32), size=(5, 5))
mask_out = ndi.gaussian_filter(mask_out, 0.8)

alpha_soft = ndi.gaussian_filter(alpha, 2.0)
out = np.zeros(img.shape, dtype=np.uint8)
out[..., 0] = np.clip(dist_out / 6.0, 0, 255).astype(np.uint8)
out[..., 1] = np.clip(mask_out * 255.0, 0, 255).astype(np.uint8)
out[..., 2] = np.clip(alpha_soft * 255.0, 0, 255).astype(np.uint8)
Image.fromarray(out).save(dst)
print("slady:", count, "max dist px:", float(dist.max()))
