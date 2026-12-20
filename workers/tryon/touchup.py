"""Part-line touch-up (manuscript decision 10): find a strong, thin vertical line between the hairline
and the brows and paint it out. Conservative settings from the 20 Dec 2026 test."""
import numpy as np
import cv2
from PIL import Image
from parsing import parse, SKIN, L_BROW, R_BROW, HAIR

MAX_PX = 3000


def touchup(im: Image.Image):
    a = np.array(im.convert("RGB"))
    lab = parse(im)
    brows = (lab == L_BROW) | (lab == R_BROW)
    skin, hair = lab == SKIN, lab == HAIR
    if not (skin | brows).any():
        return im, 0
    ybrow = int(np.where(brows)[0].min()) if brows.any() else int(np.where(skin)[0].min()) + 120
    ys, xs = np.where(skin | brows)
    cx = int(np.median(xs))
    fw = int(np.percentile(xs, 95) - np.percentile(xs, 5))
    band = hair[:, max(0, cx - fw // 3):cx + fw // 3]
    hy = np.where(band.any(1))[0]
    ytop = int(hy.min()) if len(hy) else 0
    L = cv2.cvtColor(a, cv2.COLOR_RGB2LAB)[..., 0]
    k = cv2.getStructuringElement(cv2.MORPH_RECT, (31, 1))
    th = cv2.morphologyEx(L, cv2.MORPH_TOPHAT, k)
    bh = cv2.morphologyEx(L, cv2.MORPH_BLACKHAT, k)
    reg = np.zeros(L.shape, bool)
    reg[ytop:max(0, ybrow - 2), max(0, cx - fw // 3):cx + fw // 3] = True
    m = np.zeros(L.shape, np.uint8)
    for cand in (((th > 60) & (L > 160)) & reg, ((bh > 60) & (L < 50)) & reg):
        cand = cv2.morphologyEx(cand.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((7, 3), np.uint8))
        n, cc, st, _ = cv2.connectedComponentsWithStats(cand, 8)
        for i in range(1, n):
            x, y, w, h, area = st[i]
            if h >= 40 and area / h <= 16 and h >= 1.2 * w and area >= 120:
                m[cc == i] = 255
                py, px = np.where(cc == i)
                vx, vy, x0, y0 = cv2.fitLine(np.stack([px, py], 1).astype(np.float32), cv2.DIST_L2, 0, 0.01, 0.01).ravel()
                if vy < 0:
                    vx, vy = -vx, -vy
                ext, wid = 0.25 * h, max(5, int(area / h) + 4)
                p1 = (int(x0 + vx * ((y - y0) / vy - ext)), int(y - vy * ext))
                p2 = (int(x0 + vx * ((y + h - y0) / vy + ext)), int(min(ybrow + 12, y + h + vy * ext)))
                cv2.line(m, p1, p2, 255, wid)
    if not m.any():
        return im, 0
    m = cv2.dilate(m, np.ones((5, 5), np.uint8))
    # A real part line is thin: Experiment 002 and the 20 Dec worker test removed 1,300-2,300 px at about
    # 1024 px tall. Much larger detections were smudges over the puff, so leave the image alone.
    if (m > 0).sum() > MAX_PX * m.size / (1024 * 768):
        return im, 0
    out = cv2.inpaint(cv2.cvtColor(a, cv2.COLOR_RGB2BGR), m, 7, cv2.INPAINT_TELEA)
    return Image.fromarray(cv2.cvtColor(out, cv2.COLOR_BGR2RGB)), int((m > 0).sum())
