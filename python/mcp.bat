@echo off
REM MCP server (stdio) for Claude Desktop, Claude Code and other agents
cd /d "%~dp0"
uv run --quiet python -m studio.mcp_server
