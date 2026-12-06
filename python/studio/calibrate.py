"""Oversized calibration label to find the real printable area.

Prints a ruler deliberately larger than the label in BOTH directions
(default 40 mm long x 14 mm across = 112 dots, while the head is nominally 96),
with NO offset. Every mm is numbered, so a photo shows exactly which part
lands on the label.

Run:  uv run python -m studio.calibrate [length_mm] [across_dots]
"""

from __future__ import annotations

import asyncio
import sys

from PIL import Image, ImageDraw

from . import labels

MM = 8


def calibration_image(length_mm: int = 40, across: int = 112) -> Image.Image:
    """Landscape: width = length along the label, height = across the head."""
    W, H = length_mm * MM, across
    img = Image.new("L", (W, H), 255)
    d = ImageDraw.Draw(img)
    d.fontmode = "1"
    f = labels.font(10, True)
    mid = H // 2
    # length ruler: ticks every mm on both long edges, every mm numbered
    for mm in range(length_mm + 1):
        x = min(mm * MM, W - 1)
        ln = 12 if mm % 5 == 0 else 7
        d.line([(x, 0), (x, ln)], fill=0)
        d.line([(x, H - 1 - ln), (x, H - 1)], fill=0)
        d.line([(x, mid - 3), (x, mid + 3)], fill=0)
        if mm % 10 in (4, 5, 6, 7):  # keep clear of the across rulers
            continue
        y = mid - 14 if mm % 2 == 0 else mid + 4
        d.text((x, y), str(mm), font=f, fill=0, anchor="mt")
    d.line([(0, mid), (W - 1, mid)], fill=0)
    # across ruler at several positions: tick every mm, every mm numbered
    for x0 in range(5 * MM, W - 2 * MM, 10 * MM):
        for mm in range(H // MM + 1):
            y = min(mm * MM, H - 1)
            d.line([(x0 - 3, y), (x0 + 3, y)], fill=0)
            if 0 < mm < H // MM:
                d.text((x0 + 5, y), str(mm), font=f, fill=0, anchor="lm")
        d.line([(x0, 0), (x0, H - 1)], fill=0)
    d.rectangle([0, 0, W - 1, H - 1], outline=0)
    return img


async def print_raw(img: Image.Image) -> str:
    """Print a landscape image of any height (across) without offset or cropping."""
    import os

    from fichero.printer import (DELAY_AFTER_DENSITY, DELAY_AFTER_FEED, DELAY_COMMAND_GAP,
                                 DELAY_RASTER_SETTLE, PAPER_GAP, connect)

    portrait = img.rotate(90, expand=True)
    across = portrait.width
    bpr = (across + 7) // 8
    if across % 8:
        pad = Image.new("L", (bpr * 8, portrait.height), 255)
        pad.paste(portrait, (0, 0))
        portrait = pad
    bits = portrait.point(lambda v: 1 if v < 128 else 0, "1")
    rows, raster = bits.height, bits.tobytes()
    async with connect(os.environ.get("FICHERO_ADDR")) as pc:
        await pc.set_density(2)
        await asyncio.sleep(DELAY_AFTER_DENSITY)
        await pc.set_paper_type(PAPER_GAP)
        await asyncio.sleep(DELAY_COMMAND_GAP)
        await pc.wakeup()
        await asyncio.sleep(DELAY_COMMAND_GAP)
        await pc.enable()
        await asyncio.sleep(DELAY_COMMAND_GAP)
        header = bytes([0x1D, 0x76, 0x30, 0x00, bpr, 0x00, rows & 0xFF, (rows >> 8) & 0xFF])
        await pc.send_chunked(header + raster)
        await asyncio.sleep(DELAY_RASTER_SETTLE)
        await pc.form_feed()
        await asyncio.sleep(DELAY_AFTER_FEED)
        await pc.stop_print()
    return f"kalibratie geprint: {rows} rijen x {bpr * 8} punten"


if __name__ == "__main__":
    length = int(sys.argv[1]) if len(sys.argv) > 1 else 40
    across = int(sys.argv[2]) if len(sys.argv) > 2 else 112
    print(asyncio.run(print_raw(calibration_image(length, across))))
