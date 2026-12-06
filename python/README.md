# Fichero Studio – Python agent server

A small local server that lets **AI agents and scripts** print on a Fichero / D11s
label printer. It owns the Bluetooth connection and exposes:

- an **MCP server** (stdio) with the tools `printer_status`, `connect_printer`,
  `preview_label`, `print_label`, `print_image`;
- an **HTTP API** on `http://127.0.0.1:8765` (`/docs` has the OpenAPI page);
- a minimal web page for quick prints.

It uses the same calibrated geometry as the web app (`fit: "max"` or `"center"`).

## Requirements

- Python 3.10+ and [uv](https://docs.astral.sh/uv/)
- Bluetooth LE on the computer (Windows 10/11, macOS or Linux with BlueZ)

## Run

```bash
cd python
uv run python -m studio.app          # web page + HTTP API (Windows: start.bat)
uv run python -m studio.mcp_server   # MCP server (Windows: mcp.bat)
```

Set `FICHERO_ADDR=AA:BB:CC:DD:EE:FF` (the printer's **BLE** address) to skip scanning.
The MCP server starts the HTTP server automatically when it is not running.

### Claude Desktop / Claude Code

```json
{
  "mcpServers": {
    "fichero-printer": {
      "command": "uv",
      "args": ["run", "--directory", "/path/to/fichero-studio/python", "python", "-m", "studio.mcp_server"]
    }
  }
}
```

### HTTP example

```bash
curl -X POST http://127.0.0.1:8765/api/print -H "content-type: application/json" \
  -d '{"template":"qr","qr":"https://example.com","text":"Docs","fit":"max","copies":1}'
```

Templates: `text`, `qr`, `barcode`, `date`. Images: `POST /api/print-image` (multipart).

By default the server only listens on `127.0.0.1`. Set `FICHERO_HOST=0.0.0.0` to allow other
machines on your LAN — there is no authentication, so only do this on a trusted network.

### Calibration

`uv run python -m studio.calibrate` prints an oversized ruler label (40 mm × 14 mm) to measure
where your label sits relative to the print head. Tune with `FICHERO_DEAD_START` (dots).
