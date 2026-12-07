@echo off
REM Fichero Studio - the full label app on this computer: http://127.0.0.1:8765
REM Prints through this computer's Bluetooth, so it works in any browser (also Brave).
REM Optional: set FICHERO_ADDR=AA:BB:CC:DD:EE:FF to skip the Bluetooth scan
title Fichero Studio
cd /d "%~dp0"
set "FICHERO_OPEN=1"
if not defined UV_PROJECT_ENVIRONMENT set "UV_PROJECT_ENVIRONMENT=%LOCALAPPDATA%\fichero-studio\.venv"
echo Fichero Studio is running on http://127.0.0.1:8765
echo Keep this window open while you print. Close it to stop.
echo.
where uv >nul 2>nul
if not errorlevel 1 (
  uv run --quiet python -m studio.app
  goto done
)
if exist "%UV_PROJECT_ENVIRONMENT%\Scripts\python.exe" (
  "%UV_PROJECT_ENVIRONMENT%\Scripts\python.exe" -m studio.app
  goto done
)
echo uv is not installed. Install it from https://docs.astral.sh/uv/ and start again.
:done
if errorlevel 1 pause
