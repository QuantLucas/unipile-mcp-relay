# unipile-mcp-relay

Tiny private relay so a Claude custom connector can reach Unipile's hosted MCP
server (`https://developer.unipile.com/mcp`), which needs an `X-API-KEY` header.

Only `/<PROXY_SECRET>/mcp` is relayed; everything else returns 404. `/healthz` returns `ok`.

## Environment variables

| Name | Required | Notes |
| --- | --- | --- |
| `PROXY_SECRET` | yes | At least 32 characters. Part of the connector URL. |
| `UNIPILE_API_KEY` | yes | Your Unipile API key. Requests return 503 until it is set. |
| `UNIPILE_BRANCH` | no | Defaults to `v2.0`. |
| `UPSTREAM_URL` | no | Overrides the upstream MCP URL. |

Connector URL: `https://<your-service>.onrender.com/<PROXY_SECRET>/mcp`
