#!/usr/bin/env python3
"""Pastel App Store set: sentence-case caption, phone bleeding off the bottom,
one real UI element from the capture enlarged and floating out of the frame.

  python3 compose_pastel.py [asc-locale ...|all]   # default en-US
Captions come from pastel_captions.json; each App Store locale reads the raw
capture set that feeds it in localized/locales.json.
Writes final-pastel/<asc-locale>/0N-*.png at 1290x2796 (ASC 6.9" slot).
"""
import json, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).parent
W, H = 1290, 2796
INK = (43, 27, 46)
ROUNDED = "/System/Library/Fonts/SFNSRounded.ttf"

MAX_W = 1170
CAPTIONS = json.loads((HERE / "pastel_captions.json").read_text())
RAW_SET = {loc: name for name, st in json.loads((HERE / "localized/locales.json").read_text())["sets"].items()
           for loc in st["asc"]}

# name, gradient top/bottom, pop-out crop box in raw px (1320x2868),
# pop-out radius in raw px, extra x nudge (canvas px; pop-outs stay centred on the element)
SCREENS = [
    ("home", "#FFE6F0", "#F6BDD6", (88, 278, 1224, 808), 70, 0),
    ("lock", "#EEE7FF", "#C9B8F5", (44, 1958, 1276, 2194), 64, 0),
    ("list", "#FFEFE4", "#FFCCB0", (36, 418, 1284, 628), 44, 0),
    ("style", "#E6F4FF", "#BBDCF7", (36, 1324, 1284, 1580), 56, 0),
    ("shape", "#FFE4EC", "#F4B2C8", (198, 356, 482, 1484), 70, 0),
]


def rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def font(weight, size):
    f = ImageFont.truetype(ROUNDED, size)
    f.set_variation_by_name(weight)
    return f


def gradient(top, bottom):
    t, b = rgb(top), rgb(bottom)
    col = Image.new("RGB", (1, H))
    for y in range(H):
        k = y / (H - 1)
        col.putpixel((0, y), tuple(int(t[i] + (b[i] - t[i]) * k) for i in range(3)))
    return col.resize((W, H)).convert("RGBA")


def rounded(img, r):
    m = Image.new("L", img.size, 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, img.width - 1, img.height - 1], r, fill=255)
    out = img.convert("RGBA")
    out.putalpha(m)
    return out


def shadow(canvas, box, r, alpha, blur, dy):
    pad = blur * 3
    x0, y0, x1, y1 = box
    s = Image.new("RGBA", (x1 - x0 + pad * 2, y1 - y0 + pad * 2), (0, 0, 0, 0))
    ImageDraw.Draw(s).rounded_rectangle([pad, pad, pad + x1 - x0, pad + y1 - y0], r, fill=(40, 10, 40, alpha))
    canvas.alpha_composite(s.filter(ImageFilter.GaussianBlur(blur)), (x0 - pad, y0 - pad + dy))


def split(words, n, f):
    """Best split of words into n lines: smallest widest line."""
    if n == 1:
        return [" ".join(words)]
    best = None
    for i in range(1, len(words) - n + 2):
        cand = [" ".join(words[:i])] + split(words[i:], n - 1, f)
        if best is None or max(map(f.getlength, cand)) < max(map(f.getlength, best)):
            best = cand
    return best


def wrap(caption):
    """Explicit \\n wins; else two balanced lines, shrinking 112 -> 88 before going to three."""
    for lines_n in (2, 3):
        for size in range(112, 84, -4):
            f = font("Heavy", size)
            lines = caption.split("\n") if "\n" in caption else split(caption.split(), min(lines_n, len(caption.split())), f)
            if max(map(f.getlength, lines)) <= MAX_W:
                return f, lines
    return f, lines


def compose(raw, caption, sub, top, bottom, crop, crop_r, pop_dx, out):
    c = gradient(top, bottom)
    d = ImageDraw.Draw(c)

    # Caption block
    f, lines = wrap(caption)
    lh = round(f.size * 1.14)
    y = 200 if len(lines) < 3 else 160
    for line in lines:
        d.text((W / 2, y), line, font=f, fill=INK, anchor="ma")
        y += lh
    for size in range(52, 38, -2):
        fs = font("Medium", size)
        if fs.getlength(sub) <= MAX_W:
            break
    d.text((W / 2, y + 26), sub, font=fs, fill=INK + (170,), anchor="ma")
    text_bottom = y + 26 + fs.size

    # Phone: screenshot + black bezel, bleeding off the bottom edge
    shot = Image.open(raw).convert("RGB")
    sw = 980
    k = sw / shot.width
    shot = shot.resize((sw, round(shot.height * k)), Image.LANCZOS)
    bezel = 24
    px, py = (W - sw) // 2, max(760, text_bottom + 90)
    frame = (px - bezel, py - bezel, px + sw + bezel, py + shot.height + bezel)
    shadow(c, frame, 150, 70, 40, 30)
    ImageDraw.Draw(c).rounded_rectangle(frame, 150, fill=(18, 16, 20, 255))
    c.alpha_composite(rounded(shot, 126), (px, py))

    # Pop-out: the real element, 1.16x the phone's scale, floating over the frame
    el = Image.open(raw).convert("RGB").crop(crop)
    pk = k * 1.16
    el = el.resize((round(el.width * pk), round(el.height * pk)), Image.LANCZOS)
    er = round(crop_r * pk)
    cx = px + round((crop[0] + crop[2]) / 2 * k)
    ex = min(max(cx - el.width // 2 + pop_dx, 40), W - 40 - el.width)
    ey = py + round(crop[1] * k) - round((el.height - (crop[3] - crop[1]) * k) / 2)
    shadow(c, (ex, ey, ex + el.width, ey + el.height), er, 90, 34, 26)
    c.alpha_composite(rounded(el, er), (ex, ey))

    out.parent.mkdir(parents=True, exist_ok=True)
    c.convert("RGB").save(out, "PNG", optimize=True)
    print(out.relative_to(HERE))


if __name__ == "__main__":
    args = sys.argv[1:] or ["en-US"]
    for loc in (list(RAW_SET) if args == ["all"] else args):
        for i, ((scr, t, b, crop, r, dx), (cap, sub)) in enumerate(zip(SCREENS, CAPTIONS[loc]), 1):
            compose(HERE / "localized/raw" / RAW_SET[loc] / f"{scr}.png", cap, sub, t, b, crop, r, dx,
                    HERE / "final-pastel" / loc / f"0{i}-{scr}.png")
