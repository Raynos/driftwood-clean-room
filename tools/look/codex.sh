#!/usr/bin/env bash
# codex exec with every browser-driving MCP server and plugin off (Jake: Chrome must be headless; none may open a window).
exec codex exec \
  -c mcp_servers.playwright.enabled=false \
  -c mcp_servers.chrome-devtools.enabled=false \
  -c mcp_servers.node_repl.enabled=false \
  -c 'plugins."chrome@openai-bundled".enabled=false' \
  -c 'plugins."browser@openai-bundled".enabled=false' \
  -c 'plugins."computer-use@openai-bundled".enabled=false' \
  -c 'plugins."unified-computer-use@openai-bundled".enabled=false' \
  "$@"
