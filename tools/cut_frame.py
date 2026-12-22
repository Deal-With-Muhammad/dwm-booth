"""Turns a photograph with green-screen windows into a frame people can pose in.

  python tools/cut_frame.py IN.jpg OUT.webp [--depth 0.5] [--glass 0.0] [--scan 0.0]
                            [--flat] [--min-area 0.006] [--force-axis]

Writes OUT.webp (1080x1920, windows transparent) and prints the windows as JSON:
centre x/y, width, height as fractions of the sheet, and rotation in degrees.

Needs opencv-python-headless, numpy, pillow.
"""
import argparse, json, sys
import cv2
import numpy as np
from PIL import Image

W, H = 1080, 1920


def smooth(lo, hi, x):
    t = np.clip((x - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def cover(img, w, h):
    ih, iw = img.shape[:2]
    s = max(w / iw, h / ih)
    r = cv2.resize(img, (round(iw * s), round(ih * s)), interpolation=cv2.INTER_AREA)
    y, x = (r.shape[0] - h) // 2, (r.shape[1] - w) // 2
    return r[y:y + h, x:x + w]


def cut(path, depth=0.45, glass=0.0, scan=0.0, min_area=0.006, force_axis=False, join=0):
    rgb = np.asarray(Image.open(path).convert("RGB")).astype(np.float32) / 255
    # Work at twice the output size, so the edge is resolved before it is reduced.
    rgb = cover(rgb, W, H) if rgb.shape[1] < W * 1.3 else rgb
    h, w = rgb.shape[:2]
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    green = g - np.maximum(r, b)

    # Only big connected areas are windows. A leaf or a bottle stays a leaf or a bottle.
    solid = (green > 0.45).astype(np.uint8)
    solid = cv2.morphologyEx(solid, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    n, lab, stats, cent = cv2.connectedComponentsWithStats(solid, connectivity=8)
    big = [i for i in range(1, n) if stats[i, cv2.CC_STAT_AREA] > min_area * w * h]
    # A scrap of screen seen past a claw or through a loop of string is still
    # screen: it is cut too, and belongs to whichever window it is nearest.
    scraps = [i for i in range(1, n) if i not in big and stats[i, cv2.CC_STAT_AREA] > 60]
    windows = np.isin(lab, big + scraps).astype(np.uint8)
    owner = {i: [i] for i in big}
    for j in scraps:
        x, y = cent[j]
        def away(i):
            l, t, ww, hh = stats[i, :4]
            return max(l - x, x - l - ww, 0) + max(t - y, y - t - hh, 0)
        owner[min(big, key=away)].append(j)
    near = cv2.dilate(windows, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (31, 31))) > 0
    # Small green gaps cut off by an occluder (between two toes of a paw) belong to the window.
    hull_all = np.zeros((h, w), np.uint8)
    slots = []
    # Panes with a bar between them are one window: `join` is how wide a bar to look past.
    groups = [np.isin(lab, owner[i]).astype(np.uint8) for i in big]
    if join:
        m, glab = cv2.connectedComponents(cv2.dilate(windows, np.ones((join, join), np.uint8)))
        groups = [((glab == i) & (windows > 0)).astype(np.uint8) for i in range(1, m)]
    for mask in groups:
        cs, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        hull = cv2.convexHull(np.vstack(cs))
        if not join:
            cv2.fillConvexPoly(hull_all, hull, 1)
        (cx, cy), (rw, rh), a = cv2.minAreaRect(hull)
        if rw < 1 or rh < 1:
            continue
        # OpenCV versions disagree about the range; settle on -45..45.
        while a > 45:
            a -= 90; rw, rh = rh, rw
        while a < -45:
            a += 90; rw, rh = rh, rw
        x, y, bw, bh = cv2.boundingRect(hull)
        # A tilted print keeps its tilt; a round porthole has none.
        boxy = cv2.contourArea(hull) / (rw * rh) > 0.9
        if boxy and abs(a) > 0.6 and not force_axis:
            slots.append([cx, cy, rw, rh, a])
        else:
            slots.append([x + bw / 2, y + bh / 2, bw, bh, 0.0])
    near |= hull_all > 0

    ag = smooth(0.10, 0.62, green) * near            # how much of this pixel is screen
    alpha = 1 - ag
    a3 = np.maximum(alpha, 1e-3)[..., None]
    fg = np.clip((rgb - (1 - alpha)[..., None] * np.array([0, 1, 0], np.float32)) / a3, 0, 1)
    # Light bounced off the screen onto whatever is next to it.
    spill = cv2.GaussianBlur(cv2.dilate(windows, np.ones((61, 61), np.uint8)).astype(np.float32), (0, 0), 12)
    lim = np.maximum(fg[..., 0], fg[..., 2])
    excess = np.clip(fg[..., 1] - lim, 0, None) * np.clip(spill * 1.4, 0, 1)
    fg[..., 1] -= excess

    out = cv2.resize(np.dstack([fg * alpha[..., None], alpha]), (W, H), interpolation=cv2.INTER_AREA)
    A = out[..., 3]
    F = out[..., :3] / np.maximum(A, 1e-3)[..., None]
    F = np.where(A[..., None] > 0.004, F, 0)

    # Inside the windows: a shadow falling in from the rim, then a breath of glare.
    hole = 1 - A
    rim = cv2.GaussianBlur(A, (0, 0), 13)
    rim = np.maximum(rim, np.roll(cv2.GaussianBlur(A, (0, 0), 20), 12, axis=0))
    dark = np.clip(rim * depth, 0, 0.8) * hole
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    light = np.zeros_like(A)
    if glass:
        for cx, cy, sw, sh, _ in slots:
            u = (xx / W - cx / w) / (sw / w); v = (yy / H - cy / h) / (sh / h)
            inside = (np.abs(u) < 0.6) & (np.abs(v) < 0.6)
            d = u + v * 0.55
            streak = smooth(-0.52, -0.30, d) * (1 - smooth(-0.24, -0.20, d)) + 0.6 * smooth(-0.17, -0.12, d) * (1 - smooth(-0.09, -0.06, d))
            light = np.maximum(light, streak * inside * glass * hole)
    if scan:
        dark = np.maximum(dark, ((yy.astype(int) // 2) % 2 == 0) * scan * hole)

    # Fold shadow (black) and glare (white) into one straight-alpha layer.
    premul = F * A[..., None]
    la = light
    premul = premul + (la[..., None]) * 1.0
    alpha2 = A + la * (1 - A)
    alpha3 = alpha2 + dark * (1 - alpha2)
    col = premul / np.maximum(alpha3, 1e-4)[..., None]
    final = np.dstack([np.clip(col, 0, 1), np.clip(alpha3, 0, 1)])

    slots = [dict(x=round(float(c[0] / w), 4), y=round(float(c[1] / h), 4), w=round(float(c[2] / w), 4),
                  h=round(float(c[3] / h), 4), r=round(float(c[4]), 2)) for c in slots]
    # Reading order, by rows: two windows share a row when their centres are close.
    slots.sort(key=lambda s: s["y"])
    rows, row = [], []
    for s in slots:
        if row and abs(s["y"] - row[0]["y"]) > min(s["h"], row[0]["h"]) * 0.5:
            rows.append(row); row = []
        row.append(s)
    if row: rows.append(row)
    slots = [s for rw_ in rows for s in sorted(rw_, key=lambda s: s["x"])]
    leftover = float(((F[..., 1] - np.maximum(F[..., 0], F[..., 2]) > 0.22) & (A > 0.5)).mean())
    return (final * 255 + 0.5).astype(np.uint8), slots, leftover


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("src"); p.add_argument("out")
    p.add_argument("--depth", type=float, default=0.45)
    p.add_argument("--glass", type=float, default=0.0)
    p.add_argument("--scan", type=float, default=0.0)
    p.add_argument("--min-area", type=float, default=0.006)
    p.add_argument("--force-axis", action="store_true")
    p.add_argument("--quality", type=int, default=84)
    a = p.parse_args()
    img, slots, leftover = cut(a.src, a.depth, a.glass, a.scan, a.min_area, a.force_axis)
    Image.fromarray(img, "RGBA").save(a.out, "WEBP", quality=a.quality, method=6, alpha_quality=90)
    json.dump(dict(slots=slots, greenLeft=round(leftover, 5)), sys.stdout)
    print()
