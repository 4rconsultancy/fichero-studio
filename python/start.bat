@echo off
REM Fichero Studio (Python) - local web UI + HTTP API on http://127.0.0.1:8765
REM Optional: set FICHERO_ADDR=AA:BB:CC:DD:EE:FF to skip the Bluetooth scan
cd /d "%~dp0"
start "" http://127.0.0.1:8765/
uv run --quiet python -m studio.app
