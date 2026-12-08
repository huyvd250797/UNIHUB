import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { gzipSync } from "node:zlib";
import { fetchSource } from "../lib/server/source-http";
test("source HTTP transport preserves cookies, decompresses, and never follows redirects automatically", async () => {
  process.env.UNIHUB_APP_URL = "http://127.0.0.1:3000";
  const server = createServer((req, res) => {
    if (req.url === "/redirect") {
      res.writeHead(302, { Location: "https://outside.invalid/" });
      res.end();
      return;
    }
    res.setHeader("Set-Cookie", [
      "csrf=one; Path=/",
      "portal=two; HttpOnly; Path=/",
    ]);
    res.setHeader("Content-Encoding", "gzip");
    res.end(gzipSync('{"ok":true}'));
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const origin = `http://127.0.0.1:${(server.address() as any).port}`;
  try {
    const response = await fetchSource(new URL(origin));
    assert.deepEqual(await response.json(), { ok: true });
    assert.equal(response.headers.getSetCookie().length, 2);
    const redirect = await fetchSource(new URL(origin + "/redirect"));
    assert.equal(redirect.status, 302);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((r) => server.close(() => r()));
  }
});
test("source transport aborts stalled requests and rejects metadata destinations before connecting", async () => {
  process.env.UNIHUB_APP_URL = "http://127.0.0.1:3000";
  const server = createServer(() => {});
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  try {
    await assert.rejects(() =>
      fetchSource(
        new URL(`http://127.0.0.1:${(server.address() as any).port}`),
        { signal: AbortSignal.timeout(20) },
      ),
    );
    await assert.rejects(
      () => fetchSource(new URL("http://169.254.169.254/latest/")),
      /không được truy cập/,
    );
  } finally {
    server.closeAllConnections();
    await new Promise<void>((r) => server.close(() => r()));
  }
});
