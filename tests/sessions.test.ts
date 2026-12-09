import { test } from "node:test";
import assert from "node:assert/strict";
import type { BrowserContext } from "playwright";
import { Session, Sessions, IDLE_MS } from "../worker/sessions";
import type { EpuConnector } from "../worker/epu";
test("cách ly phiên, serialize thao tác và đóng phiên thực sự", async () => {
  let closed = 0;
  const context = {
    close: async () => {
      closed++;
    },
  } as unknown as BrowserContext;
  const a = new Session("a", context, {} as EpuConnector),
    b = new Session("b", context, {} as EpuConnector),
    store = new Sessions();
  store.add(a);
  store.add(b);
  assert.notEqual(a.id, b.id);
  assert.equal(store.get(a.id).username, "a");
  const sequence: number[] = [];
  await Promise.all([
    a.run(async () => {
      await new Promise((r) => setTimeout(r, 15));
      sequence.push(1);
    }),
    a.run(async () => {
      sequence.push(2);
    }),
  ]);
  assert.deepEqual(sequence, [1, 2]);
  await store.remove(a.id);
  assert.equal(closed, 1);
  assert.throws(() => store.get(a.id), /hết hạn/);
  assert.equal(store.get(b.id).username, "b");
  b.lastUsed = Date.now() - IDLE_MS - 1;
  assert.throws(() => store.get(b.id), /hết hạn/);
});
test("thao tác lỗi không làm kẹt hàng đợi của phiên", async () => {
  const s = new Session(
    "a",
    { close: async () => {} } as unknown as BrowserContext,
    {} as EpuConnector,
  );
  await assert.rejects(() =>
    s.run(async () => {
      throw new Error("source failed");
    }),
  );
  assert.equal(await s.run(async () => 42), 42);
});
