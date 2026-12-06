"""Fichero Studio web server: UI at http://127.0.0.1:8765 + JSON API for agents."""

from __future__ import annotations

import io
import logging
import os
from pathlib import Path

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse, JSONResponse, Response
from PIL import Image
from pydantic import BaseModel

from . import labels
from .printer import PrinterService

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")

STATIC = Path(__file__).resolve().parent.parent / "static"
app = FastAPI(title="Fichero Studio", version="1.0")
printer = PrinterService()


class Label(BaseModel):
    template: str = "text"
    text: str = ""
    subtext: str = ""
    qr: str = ""
    barcode: str = ""
    label_mm: int = 30
    align: str = "center"
    bold: bool = True
    border: bool = False
    invert: bool = False
    fit: str = "max"  # "max" = every printable dot, "center" = centred on the label


class PrintJob(Label):
    copies: int = 1
    density: int = 2


def _render(lbl: Label) -> Image.Image:
    try:
        return labels.render(**lbl.model_dump())
    except ValueError as e:
        raise HTTPException(400, str(e))


@app.get("/")
def index():
    return FileResponse(STATIC / "index.html")


@app.get("/api/status")
async def status():
    return await printer.poll()


@app.post("/api/connect")
async def connect():
    return await printer.connect()


@app.post("/api/preview")
def preview(lbl: Label):
    return Response(labels.preview_png(_render(lbl)), media_type="image/png")


@app.post("/api/print")
async def print_label(job: PrintJob):
    img = _render(job)
    try:
        msg = await printer.print_label(img, job.copies, job.density)
        return {"ok": True, "message": msg}
    except Exception as e:
        return JSONResponse({"ok": False, "message": str(e)}, status_code=503)


async def _upload_image(file: UploadFile, dither: str, label_mm: int, fit: str = "max") -> Image.Image:
    try:
        src = Image.open(io.BytesIO(await file.read()))
    except Exception:
        raise HTTPException(400, "Kon de afbeelding niet lezen")
    return labels.fit_image(src, label_mm, dither not in ("0", "false", "False", ""), fit)


@app.post("/api/preview-image")
async def preview_image(file: UploadFile = File(...), dither: str = Form("1"), label_mm: int = Form(30),
                        fit: str = Form("max")):
    return Response(labels.preview_png(await _upload_image(file, dither, label_mm, fit)), media_type="image/png")


@app.post("/api/print-image")
async def print_image(file: UploadFile = File(...), dither: str = Form("1"), label_mm: int = Form(30),
                      copies: int = Form(1), density: int = Form(2), fit: str = Form("max")):
    img = await _upload_image(file, dither, label_mm, fit)
    try:
        msg = await printer.print_label(img, copies, density)
        return {"ok": True, "message": msg}
    except Exception as e:
        return JSONResponse({"ok": False, "message": str(e)}, status_code=503)


def main() -> None:
    import uvicorn

    host = os.environ.get("FICHERO_HOST", "127.0.0.1")
    port = int(os.environ.get("FICHERO_PORT", "8765"))
    uvicorn.run(app, host=host, port=port, log_level="warning")


if __name__ == "__main__":
    main()
