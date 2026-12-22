"""Cuts every frame in FRAMES from art/raw, and prints people into a preview of each.

  python tools/build_frames.py [id ...]        (all of them when none is named)

Writes public/frames/<id>.webp, a small one for choosing by (-s), a preview with
people in it (-p), its thumbnail (-t), and src/frames/slots.json. The originals are large, so art/ is not in the repository.
"""
import json, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import cv2
import numpy as np
from PIL import Image
sys.path.insert(0, str(Path(__file__).parent))
from cut_frame import cut, W, H

ROOT = Path(__file__).resolve().parent.parent
RAW, OUT, PEOPLE = ROOT / "art/raw", ROOT / "public/frames", ROOT / "public/people"

# id: (start of the file name, cast shown in the preview, options for cut())
FRAMES = {
    # places
    "laundromat": ("Stacked_washing", "friends", dict(depth=.55, glass=.14)),
    "vending": ("Vending", "uni", dict(depth=.45, glass=.10)),
    "subway": ("Commuter", "friends", dict(depth=.25)),
    "neighbours": ("Cat_sitting_on_apartment_window_29", "far", dict(depth=.5)),
    "bus": ("Red_bus", "uni", dict(depth=.5, glass=.14)),
    "camper": ("Camper", "far", dict(depth=.5, glass=.14, join=31)),
    "car": ("Raindrops", "him", dict(depth=.5, glass=.16, force_axis=True)),
    "cinema": ("Popcorn", "couple", dict(depth=.2, force_axis=True)),
    "courtyard": ("Moroccan", "couple", dict(depth=.5)),
    "museum": ("Gold_frame", "gran", dict(depth=.45)),
    "porthole": ("Blue_apartment", "uni", dict(depth=.6, glass=.10)),
    # playful
    "cat": ("Cat_lying", "couple", dict(depth=.12)),
    "dog": ("Terrier", "gran", dict(depth=.10)),
    "claw": ("Arcade_claw", "friends", dict(depth=.5, glass=.10)),
    "goldfish": ("Goldfish_swimming", "couple", dict(depth=.45, glass=.12, min_area=.02, force_axis=True)),
    "capsules": ("Wooden_drawer", "friends", dict(depth=.35, glass=.18)),
    "bento": ("Bento_box", "couple", dict(depth=.5)),
    "tvs": ("Four_CRT_televisions_with", "friends", dict(depth=.5, glass=.12, scan=.10, force_axis=True)),
    "cake": ("Cake_with", "gran", dict(depth=.15)),
    "chocolates": ("Heart-shaped", "couple", dict(depth=.45)),
    "snow-globe": ("Snow_globe", "gran", dict(depth=.4, glass=.12)),
    # keepsakes
    "street": ("Hand_holding", "friends", dict(depth=.10)),
    "phone-case": ("Phone_on_cafe", "couple", dict(depth=.15)),
    "jeans": ("Photo_strip_in_jeans", "friends", dict(depth=.10)),
    "fridge": ("Vintage_fridge", "gran", dict(depth=.12)),
    "picnic": ("Picnic", "friends", dict(depth=.10)),
    "scrapbook": ("Scrapbook", "couple", dict(depth=.12)),
    "string": ("Instant_photos", "uni", dict(depth=.12)),
    "film": ("Film_strips_on_glowing", "far", dict(depth=.10)),
    "locket": ("Open_brass_locket", "far", dict(depth=.45, glass=.08)),
    "parcel": ("Brown_paper", "far", dict(depth=.08)),
    "vinyl": ("Hands_holding", "her", dict(depth=.12)),
    "locker": ("Open_school_locker", "uni", dict(depth=.12)),
}


def people(cast):
    if cast == "far":   # two people in two places, turn about
        names = ["her-3", "him-2", "her-1", "him-4", "her-4", "him-1", "her-2", "him-3"]
    else:
        names = [f"{cast}-{i}" for i in (1, 2, 3, 4, 1, 3, 2, 4)]
    return [Image.open(PEOPLE / f"{n}.webp").convert("RGB") for n in names]


def place(sheet, photo, s):
    """Cover-fit, faces kept a little above centre, turned with the print."""
    w, h = max(2, round(s["w"] * W) + 6), max(2, round(s["h"] * H) + 6)
    k = max(w / photo.width, h / photo.height)
    p = photo.resize((round(photo.width * k), round(photo.height * k)), Image.LANCZOS)
    x, y = (p.width - w) // 2, round((p.height - h) * .42)
    p = p.crop((x, y, x + w, y + h)).convert("RGBA")
    if s["r"]:
        p = p.rotate(-s["r"], expand=True, resample=Image.BICUBIC)
    sheet.alpha_composite(p, (max(0, round(s["x"] * W - p.width / 2)), max(0, round(s["y"] * H - p.height / 2)))) \
        if s["x"] * W - p.width / 2 >= 0 and s["y"] * H - p.height / 2 >= 0 else \
        sheet.paste(p, (round(s["x"] * W - p.width / 2), round(s["y"] * H - p.height / 2)), p)


# Where the filling shows in the picnic sandwich, in pixels.
FILLING = [
    [(196, 739), (215, 753), (231, 781), (264, 781), (285, 805), (298, 832), (268, 865), (229, 882), (228, 849), (264, 820), (248, 792), (219, 784), (200, 766)],
    [(33, 827), (43, 786), (66, 776), (78, 776), (59, 821), (57, 873), (71, 914), (101, 941), (83, 937), (53, 902), (31, 877)],
    [(109, 716), (136, 704), (145, 712), (125, 728), (120, 740), (111, 735)],
    [(153, 924), (194, 907), (208, 909), (175, 926), (157, 935)],
]


def retouch(fid, img):
    """Small repairs to single frames, by colour, on the finished cut-out."""
    c = img[..., :3].astype(np.int16)
    r, g, b = c[..., 0], c[..., 1], c[..., 2]
    if fid in ("snow-globe", "goldfish"):  # flecks of the green screen, left in the snow and the glass
        fleck = (g - np.maximum(r, b)) > 8
        img[..., 1] = np.where(fleck, np.maximum(r, b), g).astype(np.uint8)
    if fid == "picnic":  # the sandwich filling: tomato
        h, w = r.shape
        inside = np.zeros((h, w), np.uint8)
        for shape in FILLING:
            cv2.fillPoly(inside, [np.array(shape, np.int32)], 1)
        meat = (inside == 1) & (r - g > 16) & (g - b < 34)
        soft = cv2.GaussianBlur(meat.astype(np.float32), (0, 0), 1.1)[..., None]
        tomato = np.stack([r * .92, g * .42, b * .30], -1)
        img[..., :3] = (c * (1 - soft) + tomato * soft).clip(0, 255).astype(np.uint8)
    return img


def build(item):
    fid, (prefix, cast, opts) = item
    src = next(RAW.glob(prefix + "*"))
    img, slots, left = cut(src, **opts)
    img = retouch(fid, img)
    frame = Image.fromarray(img, "RGBA")
    frame.save(OUT / f"{fid}.webp", quality=82, method=4, alpha_quality=88)
    # The picker shows somebody's own photos in every frame at once, so it needs a light one.
    frame.resize((360, 640), Image.LANCZOS).save(OUT / f"{fid}-s.webp", quality=74, method=4, alpha_quality=80)
    sheet = Image.new("RGBA", (W, H), (20, 20, 20, 255))
    for s, p in zip(slots, people(cast)):
        place(sheet, p, s)
    sheet.alpha_composite(frame)
    sheet = sheet.convert("RGB")
    sheet.resize((540, 960), Image.LANCZOS).save(OUT / f"{fid}-p.webp", quality=80, method=4)
    sheet.resize((126, 224), Image.LANCZOS).save(OUT / f"{fid}-t.webp", quality=76, method=4)
    return fid, slots, left


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    want = sys.argv[1:] or list(FRAMES)
    path = ROOT / "src/frames/slots.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    known = json.loads(path.read_text()) if path.exists() else {}
    with ProcessPoolExecutor(max_workers=6) as ex:
        for fid, slots, left in ex.map(build, [(i, FRAMES[i]) for i in want]):
            known[fid] = slots
            area = sum(s["w"] * s["h"] for s in slots)
            print(f"{fid:16} windows={len(slots)} area={area:.2f} greenLeft={left:.5f} "
                  + " ".join(f'{s["w"]:.2f}x{s["h"]:.2f}@{s["r"]:g}' for s in slots))
    path.write_text(json.dumps({k: known[k] for k in FRAMES if k in known}, indent=0))
