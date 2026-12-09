import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import { timingSafeEqual, randomBytes } from "node:crypto";
import { chromium, type Browser } from "playwright";
import {
  AppError,
  SOURCE,
  VERSION,
  requiredText,
  positiveInt,
} from "../lib/contracts";
import { EpuConnector } from "./epu";
import { Session, Sessions } from "./sessions";
import { newProof, runProof } from "./proof";

const key = process.env.CONNECTOR_API_KEY || "";
if (key.length < 32 || key.includes("REPLACE_"))
  throw new Error(
    "CONNECTOR_API_KEY cần ít nhất 32 ký tự ngẫu nhiên. Chạy npm run setup.",
  );
const sessions = new Sessions();
let browserPromise: Promise<Browser> | undefined;
const pending = new Map<
  string,
  {
    context: import("playwright").BrowserContext;
    connector: EpuConnector;
    username: string;
    expires: number;
  }
>();
let pendingLogins = 0;
const attempts = new Map<string, { count: number; until: number }>();
function authorize(req: IncomingMessage) {
  const supplied = String(req.headers.authorization || "").replace(
    /^Bearer /,
    "",
  );
  if (
    Buffer.byteLength(supplied) !== Buffer.byteLength(key) ||
    !timingSafeEqual(Buffer.from(supplied), Buffer.from(key))
  )
    throw new AppError(
      "UNAUTHORIZED",
      "Không có quyền gọi dịch vụ kết nối.",
      401,
    );
}
async function body(req: IncomingMessage): Promise<Record<string, unknown>> {
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 16384)
      throw new AppError("BODY_TOO_LARGE", "Yêu cầu quá lớn.", 413);
    chunks.push(Buffer.from(chunk));
  }
  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString() || "{}");
    if (!parsed || Array.isArray(parsed) || typeof parsed !== "object") throw 0;
    return parsed;
  } catch {
    throw new AppError("INVALID_JSON", "Nội dung yêu cầu không hợp lệ.");
  }
}
function isProofRunning(session: Session) {
  return session.proof?.state === "running";
}
function send(res: ServerResponse, status: number, data: unknown) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(JSON.stringify(data));
}
async function getBrowser() {
  if (!browserPromise)
    browserPromise = chromium
      .launch({
        headless: true,
        executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
      })
      .then((b) => {
        b.on("disconnected", () => {
          browserPromise = undefined;
        });
        return b;
      })
      .catch(() => {
        browserPromise = undefined;
        throw new AppError(
          "BROWSER_UNAVAILABLE",
          "Không khởi động được Chromium. Chạy npx playwright install chromium và kiểm tra môi trường worker.",
          503,
        );
      });
  return browserPromise;
}
function checkRate(req: IncomingMessage, username: string) {
  const bucket =
    String(req.headers["x-client-key"] || "unknown") +
    ":" +
    username.toLowerCase();
  let value = attempts.get(bucket);
  if (!value || Date.now() > value.until) {
    value = { count: 0, until: Date.now() + 60000 };
    attempts.set(bucket, value);
  }
  if (++value.count > 5)
    throw new AppError(
      "RATE_LIMITED",
      "Đã thử đăng nhập nhiều lần. Vui lòng đợi một phút.",
      429,
    );
}
const server = createServer(async (req, res) => {
  try {
    authorize(req);
    const path = new URL(req.url || "/", "http://worker.local").pathname;
    const method = req.method;
    if (path === "/health" && method === "GET")
      return send(res, 200, {
        ok: true,
        version: VERSION,
        engine: "server-chromium",
        source: SOURCE,
        liveVerified: false,
      });
    if (path === "/login" && method === "POST") {
      const input = await body(req);
      const username = requiredText(input.username, "Tên đăng nhập", 50);
      if (
        typeof input.password !== "string" ||
        !input.password ||
        input.password.length > 1024
      )
        throw new AppError("INVALID_INPUT", "Vui lòng nhập mật khẩu.");
      checkRate(req, username);
      sessions.sweep();
      const previousPending = String(req.headers["x-pending-id"] || "");
      const previous = pending.get(previousPending);
      if (previous) {
        pending.delete(previousPending);
        await previous.context.close().catch(() => {});
      }
      if (
        sessions.size + pending.size + pendingLogins >= 10 ||
        pendingLogins >= 2
      )
        throw new AppError("CAPACITY", "Dịch vụ đang bận. Thử lại sau.", 503);
      pendingLogins++;
      let context;
      try {
        const b = await getBrowser();
        context = await b.newContext({ acceptDownloads: false });
        // Chỉ EPU ở bản proof. Không có ô khai báo host, không gửi tài khoản sang website khác.
        await context.route("**/*", (route) => {
          const url = new URL(route.request().url());
          if (url.origin === SOURCE && url.protocol === "https:")
            return route.continue();
          if (
            route.request().resourceType() !== "document" &&
            url.protocol === "https:" &&
            ["www.google.com", "www.gstatic.com"].includes(url.hostname)
          )
            return route.continue();
          return route.abort("blockedbyclient");
        });
        const page = await context.newPage();
        const connector = new EpuConnector(context, page);
        let password = input.password;
        input.password = "";
        let state;
        try {
          state = await connector.login(username, password);
        } finally {
          password = "";
        }
        if (state === "confirmation") {
          const pendingId = randomBytes(32).toString("base64url");
          pending.set(pendingId, {
            context,
            connector,
            username,
            expires: Date.now() + 120000,
          });
          return send(res, 202, {
            pendingConfirmation: true,
            pendingId,
            message:
              "Tài khoản đang đăng nhập ở thiết bị khác. Đăng nhập trên app có thể thay thế phiên đó.",
          });
        }
        await sessions.remove(String(req.headers["x-session-id"] || ""));
        const session = new Session(username, context, connector);
        sessions.add(session);
        return send(res, 200, {
          sessionId: session.id,
          connected: true,
          username,
          expiresAt: new Date(session.expires).toISOString(),
          mode: "live",
        });
      } catch (error) {
        await context?.close().catch(() => {});
        throw error;
      } finally {
        pendingLogins--;
      }
    }
    const id =
      typeof req.headers["x-session-id"] === "string"
        ? req.headers["x-session-id"]
        : undefined;
    if (path === "/login/confirm" && method === "POST") {
      const pendingId = String(req.headers["x-pending-id"] || "");
      const entry = pending.get(pendingId);
      if (!entry)
        throw new AppError(
          "CONFIRMATION_EXPIRED",
          "Yêu cầu xác nhận đã hết hạn. Vui lòng đăng nhập lại.",
          409,
        );
      const input = await body(req);
      if (typeof input.agree !== "boolean")
        throw new AppError("INVALID_INPUT", "Cần chọn đồng ý hoặc hủy.");
      pending.delete(pendingId);
      try {
        if (Date.now() > entry.expires)
          throw new AppError(
            "CONFIRMATION_EXPIRED",
            "Yêu cầu xác nhận đã hết hạn. Vui lòng đăng nhập lại.",
            409,
          );
        await entry.connector.confirmLogin(input.agree);
        if (!input.agree) {
          await entry.context.close();
          return send(res, 200, { cancelled: true });
        }
        await sessions.remove(id);
        const session = new Session(
          entry.username,
          entry.context,
          entry.connector,
        );
        sessions.add(session);
        return send(res, 200, {
          sessionId: session.id,
          connected: true,
          username: entry.username,
          expiresAt: new Date(session.expires).toISOString(),
          mode: "live",
        });
      } catch (error) {
        await entry.context.close().catch(() => {});
        throw error;
      }
    }
    if (path === "/logout" && method === "POST") {
      await sessions.remove(id);
      return send(res, 200, { ok: true });
    }
    const session = sessions.get(id);
    if (path === "/session" && method === "GET")
      return send(res, 200, {
        connected: true,
        username: session.username,
        expiresAt: new Date(session.expires).toISOString(),
        mode: "live",
      });
    if (path === "/proof/status" && method === "GET")
      return send(res, 200, { proof: session.proof || null });
    if (path === "/proof/cancel" && method === "POST") {
      session.cancel = true;
      return send(res, 200, { ok: true });
    }
    if (isProofRunning(session))
      throw new AppError(
        "PROOF_RUNNING",
        "Đang kiểm chứng lớp. Đợi hoàn tất hoặc dừng trước khi truy vấn khác.",
        409,
      );
    if (path === "/filters" && method === "GET")
      return send(
        res,
        200,
        await session.run(() => session.connector.filters()),
      );
    const input = await body(req);
    if (path === "/classes" && method === "POST") {
      if (typeof input.courseId !== "string" || input.courseId.length > 50)
        throw new AppError("INVALID_INPUT", "Khóa học không hợp lệ.");
      return send(
        res,
        200,
        await session.run(() =>
          session.connector.classes(input.courseId as string),
        ),
      );
    }
    if (path === "/students" && method === "POST") {
      const classId = requiredText(input.classId, "Lớp", 50),
        page = positiveInt(input.page, 1, 100);
      return send(
        res,
        200,
        await session.run(() => session.connector.query(classId, page)),
      );
    }
    if (path === "/student" && method === "POST") {
      const studentId = requiredText(input.id, "Sinh viên", 30);
      if (!/^\d+$/.test(studentId))
        throw new AppError(
          "INVALID_INPUT",
          "Mã định danh sinh viên không hợp lệ.",
        );
      return send(
        res,
        200,
        await session.run(() => session.connector.detail(studentId)),
      );
    }
    if (path === "/proof/start" && method === "POST") {
      const classId = requiredText(input.classId, "Lớp", 50);
      const options = await session.run(() => session.connector.filters());
      const selected = options.classes.find((o) => o.value === classId);
      if (isProofRunning(session))
        throw new AppError(
          "PROOF_RUNNING",
          "Tác vụ kiểm chứng đã được khởi chạy.",
          409,
        );
      if (!selected)
        throw new AppError(
          "INVALID_FILTER",
          "Lớp không có trong danh mục nguồn.",
        );
      let manualExpected: number | null = null;
      if (input.manualExpected !== null && input.manualExpected !== undefined) {
        if (
          typeof input.manualExpected !== "number" ||
          !Number.isInteger(input.manualExpected) ||
          input.manualExpected < 0 ||
          input.manualExpected > 1000000
        )
          throw new AppError(
            "INVALID_INPUT",
            "Số lượng đối chiếu không hợp lệ.",
          );
        manualExpected = input.manualExpected;
      }
      if (typeof input.allAddresses !== "boolean")
        throw new AppError("INVALID_INPUT", "Chọn phạm vi đọc địa chỉ.");
      session.cancel = false;
      session.proof = newProof(classId, selected.label, manualExpected);
      void runProof(
        session,
        session.connector,
        session.proof,
        input.allAddresses,
      );
      return send(res, 202, { proof: session.proof });
    }
    throw new AppError("NOT_FOUND", "Không có thao tác này.", 404);
  } catch (error) {
    const e =
      error instanceof AppError
        ? error
        : new AppError(
            "CONNECTOR_ERROR",
            "Không hoàn tất kết nối. Kiểm tra trạng thái nguồn và cấu hình worker.",
            502,
          );
    send(res, e.status, { error: { code: e.code, message: e.message } });
  }
});
const sweep = setInterval(() => {
  sessions.sweep();
  for (const [k, v] of attempts) if (Date.now() > v.until) attempts.delete(k);
  for (const [k, v] of pending)
    if (Date.now() > v.expires) {
      pending.delete(k);
      void v.context.close().catch(() => {});
    }
}, 30000);
sweep.unref();
server.requestTimeout = 70000;
server.headersTimeout = 10000;
server.listen(
  Number(process.env.WORKER_PORT || 4100),
  process.env.WORKER_HOST || "127.0.0.1",
  () => console.log(`UNIHUB connector ${VERSION} đã sẵn sàng.`),
);
async function shutdown() {
  clearInterval(sweep);
  server.close();
  await sessions.close();
  await Promise.all(
    [...pending.values()].map((p) => p.context.close().catch(() => {})),
  );
  await (await browserPromise)?.close();
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
