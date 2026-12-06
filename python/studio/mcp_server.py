"""MCP server so agents (Claude, Hermes, ...) can print labels.

It talks to the Fichero Studio web server (which owns the Bluetooth link) and
starts it automatically when it is not running yet.
"""

from __future__ import annotations

import os
import subprocess
import sys
import time
from pathlib import Path

import httpx
from mcp.server.fastmcp import FastMCP, Image

BASE = os.environ.get("FICHERO_URL", "http://127.0.0.1:8765").rstrip("/")
ROOT = Path(__file__).resolve().parent.parent

mcp = FastMCP(
    "fichero-printer",
    instructions=(
        "Print small thermal labels (14x30 mm default, black/white) on the user's Fichero label "
        "printer. Keep label text short (1-3 short lines). Use preview_label first when layout "
        "matters, then print_label. Templates: text, qr, barcode, date."
    ),
)


def _ensure_server() -> None:
    try:
        httpx.get(f"{BASE}/api/status", timeout=2)
        return
    except Exception:
        pass
    if not BASE.startswith("http://127.0.0.1") and not BASE.startswith("http://localhost"):
        raise RuntimeError(f"Fichero Studio niet bereikbaar op {BASE}")
    flags = 0
    if sys.platform == "win32":
        flags = subprocess.CREATE_NEW_PROCESS_GROUP | subprocess.DETACHED_PROCESS | subprocess.CREATE_NO_WINDOW
    subprocess.Popen([sys.executable, "-m", "studio.app"], cwd=ROOT, creationflags=flags,
                     stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                     start_new_session=(sys.platform != "win32"))
    for _ in range(40):
        time.sleep(0.5)
        try:
            httpx.get(f"{BASE}/api/status", timeout=2)
            return
        except Exception:
            continue
    raise RuntimeError("Kon Fichero Studio niet starten")


def _label(template, text, subtext, qr, barcode, label_mm, align, bold, border, invert, fit) -> dict:
    return dict(template=template, text=text, subtext=subtext, qr=qr, barcode=barcode,
                label_mm=label_mm, align=align, bold=bold, border=border, invert=invert, fit=fit)


@mcp.tool()
def printer_status() -> dict:
    """Get printer connection state, battery percentage and readiness."""
    _ensure_server()
    return httpx.get(f"{BASE}/api/status", timeout=10).json()


@mcp.tool()
def connect_printer() -> dict:
    """Connect to the printer over Bluetooth (scans if needed, ~10 s). Printer must be switched on."""
    _ensure_server()
    return httpx.post(f"{BASE}/api/connect", timeout=60).json()


@mcp.tool()
def preview_label(template: str = "text", text: str = "", subtext: str = "", qr: str = "",
                  barcode: str = "", label_mm: int = 30, align: str = "center", bold: bool = True,
                  border: bool = False, invert: bool = False, fit: str = "max") -> Image:
    """Render a label without printing and return the image.

    template: "text" (1-3 lines, auto-sized), "qr" (QR code + optional text beside it; qr = QR
    content, falls back to text), "barcode" (Code128; barcode = value, text = optional caption),
    "date" (text + today's date). subtext: small second line for text/date. label_mm: label
    length 15-100 (default 30). align: "center" or "left". fit: "max" (use every printable dot,
    default) or "center" (slightly smaller area, visually centred on the label).
    """
    _ensure_server()
    r = httpx.post(f"{BASE}/api/preview", json=_label(template, text, subtext, qr, barcode,
                                                        label_mm, align, bold, border, invert, fit), timeout=20)
    if r.status_code != 200:
        raise ValueError(r.text)
    return Image(data=r.content, format="png")


@mcp.tool()
def print_label(template: str = "text", text: str = "", subtext: str = "", qr: str = "",
                barcode: str = "", label_mm: int = 30, align: str = "center", bold: bool = True,
                border: bool = False, invert: bool = False, fit: str = "max", copies: int = 1,
                density: int = 2) -> dict:
    """Print a label. Same parameters as preview_label, plus copies (1-50) and density
    (0 light, 1 normal, 2 dark)."""
    _ensure_server()
    body = _label(template, text, subtext, qr, barcode, label_mm, align, bold, border, invert, fit)
    body.update(copies=copies, density=density)
    r = httpx.post(f"{BASE}/api/print", json=body, timeout=180)
    return r.json() if r.headers.get("content-type", "").startswith("application/json") else {"ok": False, "message": r.text}


@mcp.tool()
def print_image(path: str, copies: int = 1, density: int = 2, dither: bool = True, label_mm: int = 30,
                fit: str = "max") -> dict:
    """Print an image file (png/jpg) scaled to fit the label. dither=True for photos/logos with
    grey tones, False for crisp black/white graphics."""
    _ensure_server()
    p = Path(path).expanduser()
    with p.open("rb") as fh:
        r = httpx.post(f"{BASE}/api/print-image", files={"file": (p.name, fh)},
                       data={"dither": "1" if dither else "0", "label_mm": str(label_mm),
                             "copies": str(copies), "density": str(density), "fit": fit}, timeout=180)
    return r.json() if r.headers.get("content-type", "").startswith("application/json") else {"ok": False, "message": r.text}


def main() -> None:
    mcp.run()


if __name__ == "__main__":
    main()
