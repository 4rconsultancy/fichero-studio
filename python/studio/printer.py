"""One long-lived connection to the Fichero printer, shared by UI and agents."""

from __future__ import annotations

import asyncio
import contextlib
import json
import logging
import os
import time
from pathlib import Path

from PIL import Image

from fichero.printer import (
    BYTES_PER_ROW,
    DELAY_AFTER_DENSITY,
    DELAY_AFTER_FEED,
    DELAY_COMMAND_GAP,
    DELAY_RASTER_SETTLE,
    PAPER_GAP,
    PrinterError,
    PrinterNotReady,
    connect,
)

from .labels import HEAD_PX, to_print_orientation

log = logging.getLogger("fichero-studio")

CONFIG_DIR = Path(os.environ.get("APPDATA") or Path.home() / ".config") / "fichero-studio"
CONFIG_FILE = CONFIG_DIR / "config.json"
IDLE_DISCONNECT_S = int(os.environ.get("FICHERO_IDLE_S", "180"))


def _load_cfg() -> dict:
    try:
        return json.loads(CONFIG_FILE.read_text())
    except Exception:
        return {}


def _save_cfg(cfg: dict) -> None:
    try:
        CONFIG_DIR.mkdir(parents=True, exist_ok=True)
        CONFIG_FILE.write_text(json.dumps(cfg, indent=2))
    except Exception as e:  # not fatal
        log.warning("could not save config: %s", e)


class PrinterService:
    def __init__(self) -> None:
        self._lock = asyncio.Lock()
        self._stack: contextlib.AsyncExitStack | None = None
        self._pc = None
        self.address: str | None = os.environ.get("FICHERO_ADDR") or _load_cfg().get("address")
        self.name: str | None = _load_cfg().get("name")
        self.battery: int | None = None
        self.state = "niet verbonden"
        self.error: str | None = None
        self.error_code: str | None = None
        self.busy = False
        self._last_used = 0.0
        self._last_poll = 0.0
        self._idle_task: asyncio.Task | None = None

    # ---------- connection ----------

    @property
    def connected(self) -> bool:
        c = getattr(self._pc, "client", None)
        return bool(c is not None and getattr(c, "is_connected", False))

    async def _disconnect(self) -> None:
        if self._stack:
            with contextlib.suppress(Exception):
                await self._stack.aclose()
        self._stack, self._pc = None, None

    async def _ensure(self):
        if self.connected:
            return self._pc
        await self._disconnect()
        self.state = "verbinden…"
        stack = contextlib.AsyncExitStack()
        try:
            try:
                pc = await stack.enter_async_context(connect(self.address))
            except Exception:
                if not self.address:
                    raise
                # cached address may be stale -> rescan once
                log.info("cached address failed, rescanning")
                self.address = None
                pc = await stack.enter_async_context(connect(None))
        except Exception:
            await stack.aclose()
            raise
        self._stack, self._pc = stack, pc
        self.address = pc.client.address if hasattr(pc.client, "address") else self.address
        with contextlib.suppress(Exception):
            info = await pc.get_all_info()
            self.name = info.get("bt_name") or self.name
        _save_cfg({"address": self.address, "name": self.name})
        await self._refresh(pc)
        if not self._idle_task or self._idle_task.done():
            self._idle_task = asyncio.create_task(self._idle_watch())
        return pc

    async def _refresh(self, pc) -> None:
        with contextlib.suppress(Exception):
            b = await pc.get_battery()
            self.battery = b if b >= 0 else None
        with contextlib.suppress(Exception):
            self.state = str(await pc.get_status())
        self._last_poll = time.monotonic()

    async def _idle_watch(self) -> None:
        while True:
            await asyncio.sleep(15)
            if self.connected and not self.busy and time.monotonic() - self._last_used > IDLE_DISCONNECT_S:
                async with self._lock:
                    await self._disconnect()
                    self.state = "niet verbonden (slaapstand)"
                return
            if not self.connected:
                return

    # ---------- public API ----------

    def status(self) -> dict:
        return {
            "connected": self.connected,
            "busy": self.busy,
            "name": self.name,
            "address": self.address,
            "battery": self.battery,
            "state": self.state if self.connected or self.busy else ("niet verbonden" if not self.error else "fout"),
            "error": self.error,
            "error_code": self.error_code,
        }

    async def connect(self) -> dict:
        async with self._lock:
            try:
                self.busy = True
                await self._ensure()
                self.error = self.error_code = None
                self._last_used = time.monotonic()
            except Exception as e:
                self.error = _friendly(e)
                self.error_code = error_code(e)
            finally:
                self.busy = False
        return self.status()

    async def poll(self) -> dict:
        """Cheap status refresh (only when already connected and idle)."""
        if self.connected and not self._lock.locked() and time.monotonic() - self._last_poll > 30:
            async with self._lock:
                if self.connected:
                    await self._refresh(self._pc)
        return self.status()

    async def print_label(self, landscape: Image.Image, copies: int = 1, density: int = 2,
                          paper: int = PAPER_GAP) -> str:
        copies = max(1, min(int(copies), 50))
        img = to_print_orientation(landscape.convert("L"))
        if img.width != HEAD_PX:
            raise ValueError("internal: raster must be 96 px wide")
        bits = img.point(lambda v: 1 if v < 128 else 0, "1")
        await self.print_raster([(bits.height, bits.tobytes())] * copies, density, paper)
        return f"{copies} label{'s' if copies > 1 else ''} afgedrukt"

    async def print_raster(self, pages: list[tuple[int, bytes]], density: int = 2,
                           paper: int = PAPER_GAP) -> None:
        """Print ready-made raster pages: (rows, data) with 12 bytes per 96-dot row, bit 1 = black."""
        density = max(0, min(int(density), 2))
        for rows, raster in pages:
            if rows < 1 or len(raster) != rows * BYTES_PER_ROW:
                raise ValueError("raster must be 12 bytes per row")

        async with self._lock:
            self.busy = True
            self.error = None
            self.error_code = None
            try:
                for attempt in (1, 2):
                    try:
                        pc = await self._ensure()
                        break
                    except Exception:
                        if attempt == 2:
                            raise
                        await self._disconnect()
                await pc.set_density(density)
                await asyncio.sleep(DELAY_AFTER_DENSITY)
                for rows, raster in pages:
                    st = await pc.get_status()
                    if not st.ok:
                        raise PrinterNotReady(f"Printer niet klaar: {st}")
                    await pc.set_paper_type(paper)
                    await asyncio.sleep(DELAY_COMMAND_GAP)
                    await pc.wakeup()
                    await asyncio.sleep(DELAY_COMMAND_GAP)
                    await pc.enable()
                    await asyncio.sleep(DELAY_COMMAND_GAP)
                    header = bytes([0x1D, 0x76, 0x30, 0x00, BYTES_PER_ROW, 0x00, rows & 0xFF, (rows >> 8) & 0xFF])
                    await pc.send_chunked(header + raster)
                    await asyncio.sleep(DELAY_RASTER_SETTLE)
                    await pc.form_feed()
                    await asyncio.sleep(DELAY_AFTER_FEED)
                    await pc.stop_print()
                await self._refresh(pc)
                self._last_used = time.monotonic()
            except Exception as e:
                self.error = _friendly(e)
                self.error_code = error_code(e)
                await self._disconnect()
                raise PrinterError(self.error) from e
            finally:
                self.busy = False

    async def disconnect(self) -> dict:
        async with self._lock:
            await self._disconnect()
            self.state = "niet verbonden"
            self.error = self.error_code = None
        return self.status()


def error_code(e: BaseException) -> str:
    """Stable code for the web app, which has its own translated messages (err.<code>)."""
    msg = " ".join(str(x) for x in (e, e.__cause__) if x).lower()
    if "no paper" in msg:
        return "noPaper"
    if "cover open" in msg:
        return "coverOpen"
    if "overheat" in msg:
        return "overheated"
    if "no fichero" in msg or "not found" in msg or "niet gevonden" in msg:
        return "notFound"
    if "bluetooth" in msg and ("off" in msg or "not available" in msg or "radio" in msg or "adapter" in msg):
        return "btOff"
    return "generic"


def _friendly(e: Exception) -> str:
    msg = str(e) or e.__class__.__name__
    if "No Fichero" in msg or "not found" in msg.lower():
        return "Printer niet gevonden. Staat hij aan en is Bluetooth op deze pc ingeschakeld?"
    if "no paper" in msg:
        return "Geen labels in de printer."
    if "cover open" in msg:
        return "De klep staat open."
    return msg
