"""Label rendering for the Fichero D11s (96 px printhead, 8 dots/mm).

Everything is designed in *landscape* (width = label length, height = 96 px)
and rotated just before printing, so previews look like the real label.
"""

from __future__ import annotations

import datetime as _dt
import os
from functools import lru_cache

from PIL import Image, ImageDraw, ImageFont, ImageOps

HEAD_PX = 96
DOTS_PER_MM = 8
# ---- Measured geometry (oversized calibration label, D11s fw 2.4.9) ----
# * The head has exactly 96 dots (12 mm); it covers 0.3-12.3 mm of a ~13.7 mm label.
# * The design's RIGHT edge is printed first, and printing starts 1.5-2.0 mm
#   into the label (label is fed past the head; reverse feed is not supported).
DEAD_START = int(os.environ.get("FICHERO_DEAD_START", "16"))  # dots, worst case 2.0 mm
DEAD_NOMINAL = 14                                            # dots, typical 1.75 mm
HEAD_TOP = 2                                                 # dots between label top and dot 0
LABEL_ACROSS = 110                                           # dots, ~13.7 mm label height


def geometry(label_mm: int, fit: str = "max") -> tuple[int, tuple[int, int, int, int]]:
    """Return (canvas_width, content_box) for a label length and fit mode.

    fit="max":    use every printable dot (canvas ends exactly where the label ends).
    fit="center": largest area that is centred on the physical label.
    """
    L = max(15, min(int(label_mm or 30), 100)) * DOTS_PER_MM
    if fit == "center":
        W = L - DEAD_NOMINAL
        # along the label: equal clearance (= worst-case dead zone) at both ends
        x0 = DEAD_START
        x1 = W - (DEAD_START - DEAD_NOMINAL)
        # across: centre on the label using the bottom (unprintable) side as the limit
        half = HEAD_PX + HEAD_TOP - LABEL_ACROSS // 2
        y0 = max(0, LABEL_ACROSS // 2 - HEAD_TOP - half)
        return W, (x0, y0, x1, HEAD_PX)
    W = L - DEAD_START
    return W, (1, 0, W - 1, HEAD_PX)


def canvas_width(label_mm: int, fit: str = "max") -> int:
    return geometry(label_mm, fit)[0]


_FONT_CANDIDATES = {
    False: [
        r"C:\Windows\Fonts\segoeui.ttf",
        r"C:\Windows\Fonts\arial.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/System/Library/Fonts/Supplemental/Arial.ttf",
    ],
    True: [
        r"C:\Windows\Fonts\segoeuib.ttf",
        r"C:\Windows\Fonts\arialbd.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
    ],
}


@lru_cache(maxsize=256)
def font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont:
    for path in _FONT_CANDIDATES[bold]:
        if os.path.exists(path):
            return ImageFont.truetype(path, size)
    return ImageFont.load_default(size=size)


def _text_size(lines: list[str], f, spacing: int) -> tuple[int, int]:
    d = ImageDraw.Draw(Image.new("L", (1, 1)))
    w = 0
    h = 0
    for i, line in enumerate(lines):
        bb = d.textbbox((0, 0), line or " ", font=f)
        w = max(w, bb[2] - bb[0])
    asc, desc = f.getmetrics()
    lh = asc + desc
    h = lh * len(lines) + spacing * (len(lines) - 1)
    return w, h


def fit_font(lines: list[str], max_w: int, max_h: int, bold: bool,
             lo: int = 8, hi: int = 96) -> ImageFont.FreeTypeFont:
    best = font(lo, bold)
    while lo <= hi:
        mid = (lo + hi) // 2
        f = font(mid, bold)
        w, h = _text_size(lines, f, spacing=max(1, mid // 10))
        if w <= max_w and h <= max_h:
            best, lo = f, mid + 1
        else:
            hi = mid - 1
    return best


def draw_text_block(img: Image.Image, box: tuple[int, int, int, int], text: str,
                    bold: bool = False, align: str = "center", max_size: int = 96) -> None:
    """Draw (multi-line) text as large as possible inside box=(x0,y0,x1,y1)."""
    lines = [l.rstrip() for l in (text or "").splitlines()][:3] or [""]
    if not any(lines):
        return
    x0, y0, x1, y1 = box
    bw, bh = x1 - x0, y1 - y0
    f = fit_font(lines, bw, bh, bold, hi=max_size)
    size = f.size if hasattr(f, "size") else 12
    spacing = max(1, size // 10)
    asc, desc = f.getmetrics()
    lh = asc + desc
    total_h = lh * len(lines) + spacing * (len(lines) - 1)
    d = ImageDraw.Draw(img)
    d.fontmode = "1"
    y = y0 + (bh - total_h) // 2
    for line in lines:
        bb = d.textbbox((0, 0), line or " ", font=f)
        tw = bb[2] - bb[0]
        x = x0 - bb[0] if align == "left" else x0 + (bw - tw) // 2 - bb[0]
        d.text((x, y), line, font=f, fill=0)
        y += lh + spacing


def _qr_image(data: str, size: int) -> Image.Image:
    import qrcode

    qr = qrcode.QRCode(border=0, error_correction=qrcode.constants.ERROR_CORRECT_M)
    qr.add_data(data)
    qr.make(fit=True)
    n = qr.modules_count
    scale = max(1, size // n)
    m = qr.get_matrix()
    img = Image.new("L", (n * scale, n * scale), 255)
    d = ImageDraw.Draw(img)
    for y, row in enumerate(m):
        for x, v in enumerate(row):
            if v:
                d.rectangle([x * scale, y * scale, (x + 1) * scale - 1, (y + 1) * scale - 1], fill=0)
    if n > size:
        raise ValueError("QR-inhoud is te lang voor dit label")
    if n * scale < size * 0.85:  # integer scale wastes space: stretch to fit (nearest keeps it sharp)
        img = img.resize((size, size), Image.NEAREST)
    return img


def _code128_modules(value: str) -> str:
    import barcode

    return barcode.get("code128", value).build()[0]


def render(template: str = "text", text: str = "", subtext: str = "", qr: str = "",
           barcode: str = "", label_mm: int = 30, align: str = "center",
           bold: bool = True, border: bool = False, invert: bool = False,
           fit: str = "max", **_ignored) -> Image.Image:
    """Return a landscape 'L' image (canvas_width(label_mm) x 96)."""
    W, box = geometry(label_mm, fit)
    H = HEAD_PX
    img = Image.new("L", (W, H), 255)
    b = 4 if border else 0
    pad = 2  # keep glyphs off the very edge
    inner = (box[0] + b + pad, box[1] + b + pad, box[2] - b - pad, box[3] - b - pad)

    if template == "date":
        today = _dt.date.today().strftime("%d-%m-%Y")
        subtext = f"{subtext}  {today}".strip() if subtext else today
        template = "text"

    if template == "text":
        if subtext:
            sub_h = 22
            draw_text_block(img, (inner[0], inner[1], inner[2], inner[3] - sub_h - 2), text, bold, align)
            draw_text_block(img, (inner[0], inner[3] - sub_h, inner[2], inner[3]), subtext, False, align, max_size=20)
        else:
            draw_text_block(img, inner, text, bold, align)

    elif template == "qr":
        data = qr or text
        if not data:
            raise ValueError("Geef QR-inhoud of tekst op")
        side = inner[3] - inner[1]
        q = _qr_image(data, side)
        qy = inner[1] + (side - q.height) // 2
        img.paste(q, (inner[0], qy))
        if text and qr:
            draw_text_block(img, (inner[0] + q.width + 6, inner[1], inner[2], inner[3]), text, bold, "left" if align == "left" else "center")

    elif template == "barcode":
        value = barcode or text
        if not value:
            raise ValueError("Geef een barcodewaarde op")
        mods = _code128_modules(value)
        avail = inner[2] - inner[0]
        mw = avail // len(mods)
        if mw < 1:
            raise ValueError("Barcode is te lang voor dit label; kies een langer label of kortere waarde")
        bw = mw * len(mods)
        x = inner[0] + (avail - bw) // 2
        label_h = 18
        d = ImageDraw.Draw(img)
        for i, b in enumerate(mods):
            if b == "1":
                d.rectangle([x + i * mw, inner[1], x + (i + 1) * mw - 1, inner[3] - label_h - 2], fill=0)
        caption = text if (text and barcode) else value
        draw_text_block(img, (inner[0], inner[3] - label_h, inner[2], inner[3]), caption, False, "center", max_size=18)

    else:
        raise ValueError(f"Onbekend sjabloon: {template}")

    if border:
        ImageDraw.Draw(img).rounded_rectangle([box[0], box[1], box[2] - 1, box[3] - 1], radius=8,
                                              outline=0, width=2)
    if invert:
        img = ImageOps.invert(img)
    return img


def fit_image(src: Image.Image, label_mm: int = 30, dither: bool = True, fit: str = "max") -> Image.Image:
    """Fit an arbitrary picture into the landscape label canvas."""
    W, box = geometry(label_mm, fit)
    H = HEAD_PX
    src = ImageOps.exif_transpose(src)
    if src.mode in ("RGBA", "LA", "P"):
        src = src.convert("RGBA")
        bg = Image.new("RGBA", src.size, "white")
        bg.alpha_composite(src)
        src = bg
    src = src.convert("L")
    bw, bh = box[2] - box[0], box[3] - box[1]
    src.thumbnail((bw, bh), Image.LANCZOS)
    img = Image.new("L", (W, H), 255)
    img.paste(src, (box[0] + (bw - src.width) // 2, box[1] + (bh - src.height) // 2))
    if dither:
        img = ImageOps.autocontrast(img, cutoff=1).convert("1")  # Floyd-Steinberg
    else:
        img = img.point(lambda v: 0 if v < 128 else 255)
    return img.convert("L")


# Extra print shift (dots), normally 0: geometry() already accounts for the dead zone.
OFFSET_X = int(os.environ.get("FICHERO_OFFSET_X", "0"))
OFFSET_Y = int(os.environ.get("FICHERO_OFFSET_Y", "0"))


def to_print_orientation(img: Image.Image) -> Image.Image:
    """Landscape design -> 96 px wide portrait raster (same as fichero CLI)."""
    if OFFSET_X or OFFSET_Y:
        # grow the canvas so nothing is cut off: blank paper is fed first
        shifted = Image.new("L", (img.width + OFFSET_X, img.height), 255)
        shifted.paste(img.convert("L"), (OFFSET_X, OFFSET_Y))
        img = shifted
    return img.rotate(90, expand=True)


def preview_png(img: Image.Image) -> bytes:
    import io

    buf = io.BytesIO()
    img.convert("1").save(buf, "PNG")
    return buf.getvalue()
