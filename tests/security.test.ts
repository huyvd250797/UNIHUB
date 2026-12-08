import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import {
  seal,
  unseal,
  isPrivateAddress,
  assertOrigin,
  assertSourceHost,
} from "../lib/server/security";
import { defaultSource, sourceSchema } from "../lib/portal";
test("source schema refuses secrets embedded in unencrypted URL or host fields", () => {
  const source = defaultSource();
  source.config.baseUrl = "https://user:password@example.com";
  assert.equal(sourceSchema.safeParse(source).success, false);
  source.config.baseUrl = "https://example.com?key=secret";
  assert.equal(sourceSchema.safeParse(source).success, false);
  source.kind = "postgres";
  source.config.host = "user:pass@database.example";
  assert.equal(sourceSchema.safeParse(source).success, false);
});
import {
  databaseQuery,
  readSource,
  type StoredSource,
} from "../lib/server/connectors";
test("secrets are encrypted, randomized and bound to institution/source", () => {
  process.env.UNIHUB_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
  const value = { password: "Fixture-only-password" };
  const cipher = seal(value, "epu:source");
  assert.ok(!cipher.includes(value.password));
  assert.notEqual(seal(value, "epu:source"), cipher);
  assert.deepEqual(unseal(cipher, "epu:source"), value);
  assert.throws(() => unseal(cipher, "dntu:source"));
  assert.throws(() => unseal(cipher + "bad", "epu:source"));
});
test("automatic source validation accepts private database addresses and rejects system destinations", async () => {
  process.env.UNIHUB_APP_URL = "https://unihub.example";
  assert.throws(() =>
    assertOrigin(
      new Request("https://unihub.example/api", {
        method: "POST",
        headers: { origin: "https://other.example" },
      }),
    ),
  );
  assertOrigin(
    new Request("https://unihub.example/api", {
      method: "POST",
      headers: { origin: "https://unihub.example" },
    }),
  );
  for (const address of [
    "127.0.0.1",
    "10.1.2.3",
    "169.254.169.254",
    "192.168.0.2",
    "::1",
    "fc00::1",
    "::ffff:127.0.0.1",
  ])
    assert.equal(isPrivateAddress(address), true, address);

  await assert.rejects(() => assertSourceHost("127.0.0.1"), /loopback/);
  for (const host of ["169.254.169.254", "::ffff:a9fe:a9fe", "fd00:ec2::254"])
    await assert.rejects(() => assertSourceHost(host), /không được truy cập/);
  const address = await assertSourceHost("10.1.2.3");
  assert.equal(address.hostname, "10.1.2.3");
});
test("SQL adapters quote configured identifiers and keep pagination parameters separate", () => {
  const c = defaultSource().config;
  c.mapping = { code: "MaSV", fullName: "HoTen" };
  for (const kind of ["postgres", "mysql", "mssql"] as const) {
    const q = databaseQuery(kind, c, 100, 50);
    assert.ok(q.sql.startsWith("SELECT"));
    assert.ok(!q.sql.includes("100"));
    assert.ok(!q.sql.includes("50"));
    assert.throws(() =>
      databaseQuery(kind, { ...c, view: "students;DROP TABLE users" }, 0, 5),
    );
  }
});
test("live API follows pagination, retains IDs, detects repeated pages and never returns truncated data", async () => {
  process.env.UNIHUB_APP_URL = "http://127.0.0.1:3000";
  let mode = "normal";
  const calls: number[] = [];
  const server = createServer((req, res) => {
    const url = new URL(req.url!, "http://localhost");
    const page = Number(url.searchParams.get("page"));
    const limit = Number(url.searchParams.get("limit"));
    calls.push(page);
    if (req.headers.authorization !== "Bearer fixture-token") {
      res.writeHead(401);
      res.end("{}");
      return;
    }
    const all = Array.from({ length: 7 }, (_, i) => ({
      student_code: `00${i + 1}`,
      full_name: `Sinh viên ${i + 1}`,
    }));
    const rows =
      mode === "repeat"
        ? all.slice(0, 3)
        : all.slice((page - 1) * limit, page * limit);
    res.setHeader("Content-Type", "application/json");
    res.end(
      JSON.stringify({
        data: rows,
        ...(mode === "no-total"
          ? {}
          : { total: mode === "oversize" ? 20001 : 7 }),
      }),
    );
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = (server.address() as { port: number }).port;
  const data = defaultSource();
  data.config.baseUrl = `http://127.0.0.1:${port}`;
  data.config.authType = "bearer";
  data.config.mapping = { code: "student_code", fullName: "full_name" };
  data.config.pageSize = 3;
  const source: StoredSource = {
    ...data,
    id: "source",
    institution_id: "epu",
    secret_cipher: null,
  };

  try {
    const rows = await readSource(source, { token: "fixture-token" }, false);
    assert.equal(rows.length, 7);
    assert.equal(rows[0].code, "001");
    assert.deepEqual(calls, [1, 2, 3]);
    mode = "no-total";
    calls.length = 0;
    assert.equal(
      (await readSource(source, { token: "fixture-token" }, false)).length,
      7,
    );
    assert.deepEqual(calls, [1, 2, 3, 4]);
    mode = "repeat";
    await assert.rejects(
      () => readSource(source, { token: "fixture-token" }, false),
      /lặp trang/,
    );
    mode = "oversize";
    await assert.rejects(
      () => readSource(source, { token: "fixture-token" }, false),
      /20.000/,
    );
    mode = "normal";
    await assert.rejects(
      () => readSource(source, { token: "incorrect" }, false),
      /HTTP 401/,
    );
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
