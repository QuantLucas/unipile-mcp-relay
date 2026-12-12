// Tiny private relay: lets a Claude custom connector reach Unipile's official
// hosted MCP server (https://developer.unipile.com/mcp), which needs an
// X-API-KEY header that the connector dialog can't send.
// Only requests to /<PROXY_SECRET>/mcp are relayed; everything else gets 404.
const http = require("http");
const crypto = require("crypto");

const PORT = process.env.PORT || 10000;
const SECRET = process.env.PROXY_SECRET || "";
const API_KEY = process.env.UNIPILE_API_KEY || "";
const UPSTREAM =
  process.env.UPSTREAM_URL ||
  `https://developer.unipile.com/mcp?branch=${process.env.UNIPILE_BRANCH || "v2.0"}`;

if (SECRET.length < 32) {
  console.error("PROXY_SECRET must be set and at least 32 characters");
  process.exit(1);
}
const expectedPath = Buffer.from(`/${SECRET}/mcp`);

// Headers passed through in each direction. Everything else is dropped,
// so nothing the caller sends (cookies, auth) reaches Unipile.
const REQ_HEADERS = ["content-type", "accept", "mcp-session-id", "mcp-protocol-version", "last-event-id"];
const RES_HEADERS = ["content-type", "mcp-session-id", "cache-control"];

function pathMatches(url) {
  const p = Buffer.from((url || "").split("?")[0]);
  return p.length === expectedPath.length && crypto.timingSafeEqual(p, expectedPath);
}

const server = http.createServer(async (req, res) => {
  if (req.url === "/healthz") return res.writeHead(200).end("ok");
  if (!pathMatches(req.url) || !["GET", "POST", "DELETE"].includes(req.method)) {
    return res.writeHead(404).end();
  }
  if (!API_KEY) return res.writeHead(503).end("UNIPILE_API_KEY not set");

  const headers = { "x-api-key": API_KEY };
  for (const h of REQ_HEADERS) if (req.headers[h]) headers[h] = req.headers[h];

  const chunks = [];
  for await (const c of req) chunks.push(c);
  const body = chunks.length ? Buffer.concat(chunks) : undefined;

  const ac = new AbortController();
  res.on("close", () => ac.abort());
  try {
    const up = await fetch(UPSTREAM, {
      method: req.method,
      headers,
      body: req.method === "POST" ? body : undefined,
      signal: ac.signal,
    });
    const out = {};
    for (const h of RES_HEADERS) {
      const v = up.headers.get(h);
      if (v) out[h] = v;
    }
    res.writeHead(up.status, out);
    if (up.body) for await (const c of up.body) res.write(c);
    res.end();
  } catch (e) {
    if (!res.headersSent) res.writeHead(502).end("upstream error");
    else res.end();
    console.error("upstream error:", e.name);
  }
});

server.listen(PORT, () => console.log(`relay listening on ${PORT}`));
