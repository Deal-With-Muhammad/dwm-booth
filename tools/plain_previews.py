"""Previews of the plain strips (drawn in the browser, so they have no cut-out to build).

  python tools/plain_previews.py     Keep the numbers in step with strip() in src/frames/frames.ts.
"""
from pathlib import Path
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
OUT, PEOPLE = ROOT / "public/frames", ROOT / "public/people"
M, G = 0.062, 0.0221
STRIPS = {  # cols, rows, cell aspect, footer, cast, paper, backdrop
    "strip": (1, 4, 1.3333, 0.1817, "friends", "#ffffff", "#c9ced3"),
    "strip-3": (1, 3, 1.3333, 0.1365, "couple", "#161616", "#d9d2c6"),
    "four": (2, 2, 0.8, 0.12, "uni", "#f4b8c5", "#efe6e4"),
    "six": (2, 3, 1.032, 0.09, "gran", "#f5d76b", "#e4e1d8"),
}
for fid, (cols, rows, asp, foot, cast, paper, back) in STRIPS.items():
    cw = (1 - M * 2 - G * (cols - 1)) / cols
    ch = cw / asp
    tall = M * 2 + ch * rows + G * (rows - 1) + foot
    W, H = 1080, 1920
    w = min(W * 0.8, H * 0.9 / tall)
    sheet = Image.new("RGB", (round(w), round(w * tall)), paper)
    for i in range(cols * rows):
        r, c = divmod(i, cols)
        p = Image.open(PEOPLE / f"{cast}-{(1, 2, 3, 4, 1, 3)[i]}.webp").convert("RGB")
        tw, th = round(cw * w), round(ch * w)
        k = max(tw / p.width, th / p.height)
        p = p.resize((round(p.width * k), round(p.height * k)), Image.LANCZOS)
        x, y = (p.width - tw) // 2, round((p.height - th) * 0.42)
        sheet.paste(p.crop((x, y, x + tw, y + th)), (round((M + c * (cw + G)) * w), round((M + r * (ch + G)) * w)))
    page = Image.new("RGB", (W, H), back)
    at = ((W - sheet.width) // 2, (H - sheet.height) // 2)
    shade = Image.new("L", (W, H), 0)
    shade.paste(95, (at[0] + 6, at[1] + 16, at[0] + sheet.width + 6, at[1] + sheet.height + 16))
    page.paste((40, 36, 32), (0, 0), shade.filter(ImageFilter.GaussianBlur(20)))
    page.paste(sheet, at)
    page.resize((540, 960), Image.LANCZOS).save(OUT / f"{fid}-p.webp", quality=80, method=4)
    page.resize((126, 224), Image.LANCZOS).save(OUT / f"{fid}-t.webp", quality=76, method=4)
