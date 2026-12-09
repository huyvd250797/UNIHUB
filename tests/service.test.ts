import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { createServer } from "node:net";
let child: ChildProcess, origin: string;
const key = "test-worker-key-only-not-production-12345";
before(async () => {
  const listener = createServer();
  await new Promise<void>((r) => listener.listen(0, "127.0.0.1", r));
  const address = listener.address();
  if (!address || typeof address === "string") throw new Error("test port");
  const port = address.port;
  await new Promise<void>((r) => listener.close(() => r()));
  origin = `http://127.0.0.1:${port}`;
  child = spawn(process.execPath, ["--import", "tsx", "worker/server.ts"], {
    env: {
      ...process.env,
      CONNECTOR_API_KEY: key,
      WORKER_PORT: String(port),
      WORKER_HOST: "127.0.0.1",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error("Worker test startup timed out")),
      10000,
    );
    child.stdout?.on("data", (chunk) => {
      if (String(chunk).includes("đã sẵn sàng")) {
        clearTimeout(timer);
        resolve();
      }
    });
    child.on("error", reject);
    child.on("exit", (code) => {
      if (code) {
        clearTimeout(timer);
        reject(new Error("Worker failed startup"));
      }
    });
  });
});
after(async () => {
  if (child && !child.killed) {
    child.kill("SIGTERM");
    await new Promise<void>((r) => child.on("exit", () => r()));
  }
});
test("worker không nhận request thiếu/sai khóa kể cả khóa Unicode", async () => {
  for (const authorization of [
    "",
    "Bearer wrong-key",
    "Bearer " + "é".repeat(key.length),
  ]) {
    const response = await fetch(origin + "/health", {
      headers: { authorization },
    });
    assert.equal(response.status, 401);
  }
});
test("health phải có khóa, không tự báo đã nghiệm thu EPU", async () => {
  const response = await fetch(origin + "/health", {
    headers: { authorization: "Bearer " + key },
  });
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.liveVerified, false);
  assert.equal(data.version, "0.1.0");
});
test("session giả không truy vấn được dữ liệu", async () => {
  const response = await fetch(origin + "/filters", {
    headers: { authorization: "Bearer " + key, "x-session-id": "fake-session" },
  });
  assert.equal(response.status, 401);
  assert.equal((await response.json()).error.code, "SESSION_EXPIRED");
});
test("input sai bị từ chối trước khi kết nối eOffice và không phản chiếu secret", async () => {
  const response = await fetch(origin + "/login", {
    method: "POST",
    headers: {
      authorization: "Bearer " + key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      username: "",
      password: "fixture-secret-never-echo",
    }),
  });
  assert.equal(response.status, 400);
  assert.ok(!(await response.text()).includes("fixture-secret-never-echo"));
});
