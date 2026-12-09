import { randomBytes } from "node:crypto";
import type { BrowserContext } from "playwright";
import { AppError, type Proof } from "../lib/contracts";
import type { EpuConnector } from "./epu";
export const IDLE_MS = 30 * 60 * 1000,
  ABSOLUTE_MS = 8 * 60 * 60 * 1000;
export class Session {
  readonly id = randomBytes(32).toString("base64url");
  readonly created = Date.now();
  lastUsed = Date.now();
  private queue: Promise<unknown> = Promise.resolve();
  closed = false;
  proof?: Proof;
  cancel = false;
  constructor(
    readonly username: string,
    readonly context: BrowserContext,
    readonly connector: EpuConnector,
  ) {}
  get expires() {
    return Math.min(this.lastUsed + IDLE_MS, this.created + ABSOLUTE_MS);
  }
  run<T>(task: () => Promise<T>): Promise<T> {
    const pending = this.queue.then(async () => {
      if (this.closed || Date.now() > this.expires)
        throw new AppError(
          "SESSION_EXPIRED",
          "Phiên app đã hết hạn. Vui lòng đăng nhập lại.",
          401,
        );
      this.lastUsed = Date.now();
      return task();
    });
    this.queue = pending.catch(() => {});
    return pending;
  }
  async close() {
    this.closed = true;
    this.cancel = true;
    await this.context.close().catch(() => {});
  }
}
export class Sessions {
  private entries = new Map<string, Session>();
  get size() {
    return this.entries.size;
  }
  add(session: Session) {
    this.entries.set(session.id, session);
  }
  get(id: string | undefined) {
    const entry = id ? this.entries.get(id) : undefined;
    if (!entry || entry.closed || Date.now() > entry.expires) {
      if (entry) {
        this.entries.delete(entry.id);
        void entry.close();
      }
      throw new AppError(
        "SESSION_EXPIRED",
        "Chưa có phiên kết nối hoặc phiên đã hết hạn. Vui lòng đăng nhập.",
        401,
      );
    }
    return entry;
  }
  async remove(id: string | undefined) {
    if (!id) return;
    const entry = this.entries.get(id);
    this.entries.delete(id);
    await entry?.close();
  }
  sweep() {
    for (const [id, s] of this.entries)
      if (s.closed || Date.now() > s.expires) {
        this.entries.delete(id);
        void s.close();
      }
  }
  async close() {
    await Promise.all([...this.entries.values()].map((s) => s.close()));
    this.entries.clear();
  }
}
