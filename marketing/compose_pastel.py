#!/usr/bin/env python3
"""Pastel App Store set: two-tone caption, sticker subline, colour blobs, phone
bleeding off the bottom, one real UI element enlarged, tilted and floating out of
the frame, and emoji in glass bubbles around the phone.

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
EMOJI = "/System/Library/Fonts/Apple Color Emoji.ttc"

MAX_W = 1170
CAPTIONS = json.loads((HERE / "pastel_captions.json").read_text())
RAW_SET = {loc: name for name, st in json.loads((HERE / "localized/locales.json").read_text())["sets"].items()
           for loc in st["asc"]}

# name, raw file, gradient top/bottom, accent, pop-out crop box in raw px (1320x2868),
# pop-out radius in raw px, pop-out tilt (deg), bubble emoji
# home-v2.png = the October capture with today's widget design pasted in (see harness notes).
SCREENS = [
    ("home", "home-v2", "#FFD9EA", "#F7A9CB", "#C2185B", (94, 282, 1226, 812), 88, -3, "🎂🎉💪"),
    ("lock", "lock", "#E7DEFF", "#BBA6F7", "#5B3CC4", (44, 1958, 1276, 2194), 64, 2.5, "🫶✨🎤"),
    ("list", "list", "#FFE7D6", "#FFB994", "#C2410C", (36, 418, 1284, 628), 44, -2.5, "🏰🎂🌴"),
    ("style", "style", "#DDF0FF", "#A7D3F7", "#1D5FAF", "slider", 56, 2.5, "🎨💖🌈"),
    ("shape", "shape", "#FFDDE8", "#F59DBC", "#BE185D", (198, 356, 482, 1484), 70, -3, "🌸💖⭐"),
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


def blobs(c, top, bottom):
    """Soft light and deep colour blobs so the backdrop isn't a flat ramp."""
    t, b = rgb(top), rgb(bottom)
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.ellipse((-420, -300, 820, 900), fill=(255, 255, 255, 150))
    d.ellipse((620, 900, 1800, 2100), fill=b + (200,))
    d.ellipse((-500, 1900, 700, 3100), fill=tuple(min(255, v + 25) for v in t) + (170,))
    c.alpha_composite(layer.filter(ImageFilter.GaussianBlur(170)))


def emoji_img(ch, size):
    f = ImageFont.truetype(EMOJI, 160)
    im = Image.new("RGBA", (200, 200), (0, 0, 0, 0))
    ImageDraw.Draw(im).text((100, 100), ch, font=f, embedded_color=True, anchor="mm")
    return im.crop(im.getbbox()).resize((size, size), Image.LANCZOS)


def bubble(c, ch, cx, cy, d, tilt):
    """Emoji in a frosted glass circle."""
    pad = 60
    s = Image.new("RGBA", (d + pad * 2, d + pad * 2), (0, 0, 0, 0))
    ImageDraw.Draw(s).ellipse((pad, pad + 18, pad + d, pad + d + 18), fill=(60, 20, 60, 70))
    c.alpha_composite(s.filter(ImageFilter.GaussianBlur(22)), (cx - d // 2 - pad, cy - d // 2 - pad))
    g = Image.new("RGBA", (d, d), (0, 0, 0, 0))
    gd = ImageDraw.Draw(g)
    gd.ellipse((0, 0, d - 1, d - 1), fill=(255, 255, 255, 200))
    gd.ellipse((4, 4, d - 5, d - 5), outline=(255, 255, 255, 255), width=4)
    e = emoji_img(ch, int(d * 0.56)).rotate(tilt, resample=Image.BICUBIC, expand=True)
    g.alpha_composite(e, ((d - e.width) // 2, (d - e.height) // 2))
    c.alpha_composite(g, (cx - d // 2, cy - d // 2))


def alpha_shadow(c, img, x, y, alpha, blur, dy):
    pad = blur * 3
    a = img.getchannel("A").point(lambda v: v * alpha // 255)
    s = Image.new("RGBA", (img.width + pad * 2, img.height + pad * 2), (50, 10, 50, 0))
    s.putalpha(Image.new("L", s.size, 0))
    m = Image.new("L", s.size, 0)
    m.paste(a, (pad, pad))
    s.putalpha(m.filter(ImageFilter.GaussianBlur(blur)))
    c.alpha_composite(s, (x - pad, y - pad + dy))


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


def find_slider(raw, height):
    """Crop box centred on the colour slider: the rows where most pixels are strongly saturated.
    Its y shifts per language because the emoji grid above it has a different number of rows."""
    im = Image.open(raw).convert("RGB")
    px = im.load()
    rows = [y for y in range(800, 2500, 2)
            if sum(1 for x in range(80, 1240, 8) if max(px[x, y]) - min(px[x, y]) > 70) > 100]
    band = max(([r for r in rows if abs(r - y) < 160] for y in rows), key=len)
    cy = (band[0] + band[-1]) // 2
    return (36, cy - height // 2, 1284, cy + height // 2)


def compose(raw, caption, sub, top, bottom, accent, crop, crop_r, tilt, emojis, out):
    c = gradient(top, bottom)
    blobs(c, top, bottom)
    d = ImageDraw.Draw(c)
    acc = rgb(accent)

    # Caption block: last line in the accent colour
    f, lines = wrap(caption)
    lh = round(f.size * 1.12)
    y = 190 if len(lines) < 3 else 150
    for i, line in enumerate(lines):
        d.text((W / 2, y), line, font=f, fill=acc if i == len(lines) - 1 and len(lines) > 1 else INK, anchor="ma")
        y += lh

    # Subline as a white sticker pill, slightly tilted
    for size in range(46, 34, -2):
        fs = font("Bold", size)
        if fs.getlength(sub) <= MAX_W - 140:
            break
    tw = round(fs.getlength(sub))
    pill = Image.new("RGBA", (tw + 88, fs.size + 50), (0, 0, 0, 0))
    pd = ImageDraw.Draw(pill)
    pd.rounded_rectangle((0, 0, pill.width - 1, pill.height - 1), pill.height // 2, fill=(255, 255, 255, 245))
    pd.text((pill.width / 2, pill.height / 2 + 2), sub, font=fs, fill=acc, anchor="mm")
    pill = pill.rotate(-1.5 if tilt < 0 else 1.5, resample=Image.BICUBIC, expand=True)
    pxl, pyl = (W - pill.width) // 2, y + 22
    alpha_shadow(c, pill, pxl, pyl, 70, 18, 10)
    c.alpha_composite(pill, (pxl, pyl))
    text_bottom = pyl + pill.height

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

    # Pop-out: the real element, 1.2x the phone's scale, white sticker rim, tilted
    if crop == "slider":
        crop = find_slider(raw, 256)
    el = Image.open(raw).convert("RGB").crop(crop)
    pk = k * 1.2
    el = el.resize((round(el.width * pk), round(el.height * pk)), Image.LANCZOS)
    er = round(crop_r * pk)
    rim = 12
    st = Image.new("RGBA", (el.width + rim * 2, el.height + rim * 2), (0, 0, 0, 0))
    ImageDraw.Draw(st).rounded_rectangle((0, 0, st.width - 1, st.height - 1), er + rim, fill=(255, 255, 255, 255))
    st.alpha_composite(rounded(el, er), (rim, rim))
    st = st.rotate(tilt, resample=Image.BICUBIC, expand=True)
    cx = px + round((crop[0] + crop[2]) / 2 * k)
    cy = py + round((crop[1] + crop[3]) / 2 * k)
    ex = min(max(cx - st.width // 2, 24), W - 24 - st.width)
    ey = cy - st.height // 2
    # Emoji bubbles on the phone edges, in slots clear of the pop-out
    slots = [(118, py + 260), (W - 118, py + 420), (112, py + 900), (W - 112, py + 1080), (118, py + 1500), (W - 118, py + 1640)]
    free = [(x, y) for x, y in slots if not (ey - 170 < y < ey + st.height + 170)]
    for i, (ch, (bx, by)) in enumerate(zip(emojis, free)):
        bubble(c, ch, bx, by, (230, 200, 180)[i], (-12, 10, -6)[i])

    alpha_shadow(c, st, ex, ey, 110, 36, 30)
    c.alpha_composite(st, (ex, ey))

    out.parent.mkdir(parents=True, exist_ok=True)
    c.convert("RGB").save(out, "PNG", optimize=True)
    print(out.relative_to(HERE))


if __name__ == "__main__":
    args = sys.argv[1:] or ["en-US"]
    for loc in (list(RAW_SET) if args == ["all"] else args):
        for i, ((scr, rawf, t, b, acc, crop, r, tilt, em), (cap, sub)) in enumerate(zip(SCREENS, CAPTIONS[loc]), 1):
            compose(HERE / "localized/raw" / RAW_SET[loc] / f"{rawf}.png", cap, sub, t, b, acc, crop, r, tilt, em,
                    HERE / "final-pastel" / loc / f"0{i}-{scr}.png")
