import { NextRequest, NextResponse } from "next/server";
import { createHmac } from "node:crypto";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const cookieName = "unihub_connection";
const allowed = new Map([
  ["health", "GET"],
  ["session", "GET"],
  ["login", "POST"],
  ["logout", "POST"],
  ["filters", "GET"],
  ["login/confirm", "POST"],
  ["classes", "POST"],
  ["students", "POST"],
  ["student", "POST"],
  ["proof/start", "POST"],
  ["proof/status", "GET"],
  ["proof/cancel", "POST"],
]);
function result(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store, private" },
  });
}
async function handle(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const path = (await context.params).path.join("/");
  if (allowed.get(path) !== req.method)
    return result(
      { error: { code: "NOT_FOUND", message: "Thao tác không hợp lệ." } },
      404,
    );
  const origin =
    process.env.APP_ORIGIN ||
    (process.env.NODE_ENV === "development" ? req.nextUrl.origin : "");
  if (
    req.method === "POST" &&
    (!origin || req.headers.get("origin") !== origin)
  )
    return result(
      {
        error: {
          code: "INVALID_ORIGIN",
          message: "Yêu cầu không đến từ địa chỉ app đã cấu hình APP_ORIGIN.",
        },
      },
      403,
    );
  const url = process.env.CONNECTOR_URL,
    key = process.env.CONNECTOR_API_KEY;
  if (!url || !key || key.length < 32 || key.includes("REPLACE_"))
    return result(
      {
        error: {
          code: "WORKER_NOT_CONFIGURED",
          message:
            "Chưa cấu hình dịch vụ kết nối. Local: chạy npm run setup và npm run dev. Vercel: cấu hình CONNECTOR_URL, CONNECTOR_API_KEY và APP_ORIGIN.",
        },
      },
      503,
    );
  let payload: string | undefined;
  if (req.method === "POST") {
    const reader = req.body?.getReader();
    const parts: Uint8Array[] = [];
    let size = 0;
    if (reader) {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > 16384) {
          await reader.cancel();
          return result(
            { error: { code: "BODY_TOO_LARGE", message: "Yêu cầu quá lớn." } },
            413,
          );
        }
        parts.push(value);
      }
    }
    payload = Buffer.concat(parts).toString() || "{}";
    try {
      JSON.parse(payload);
    } catch {
      return result(
        {
          error: {
            code: "INVALID_JSON",
            message: "Nội dung yêu cầu không hợp lệ.",
          },
        },
        400,
      );
    }
  }
  const session = req.cookies.get(cookieName)?.value;
  try {
    const target = new URL("/" + path, url);
    if (
      target.protocol !== "https:" &&
      !["127.0.0.1", "localhost", "worker"].includes(target.hostname)
    )
      return result(
        {
          error: {
            code: "WORKER_HTTPS_REQUIRED",
            message: "Dịch vụ kết nối từ xa phải dùng HTTPS.",
          },
        },
        503,
      );
    const headers: Record<string, string> = {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      "x-client-key": createHmac("sha256", key)
        .update(req.headers.get("x-forwarded-for")?.split(",")[0] || "local")
        .digest("hex"),
    };
    if (session) headers["x-session-id"] = session;
    const pendingId = req.cookies.get("unihub_pending")?.value;
    if (pendingId) headers["x-pending-id"] = pendingId;
    const upstream = await fetch(target, {
      method: req.method,
      headers,
      body: payload,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(55000),
    });
    const data = await upstream.json();
    let sessionId: string | undefined;
    if ((path === "login" || path === "login/confirm") && upstream.ok) {
      sessionId = data.sessionId;
      delete data.sessionId;
    }
    const newPendingId = data.pendingId;
    delete data.pendingId;
    const response = result(data, upstream.status);
    if (newPendingId)
      response.cookies.set("unihub_pending", newPendingId, {
        httpOnly: true,
        secure: origin.startsWith("https://"),
        sameSite: "strict",
        path: "/",
        maxAge: 120,
      });
    else if (path === "login/confirm" || path === "logout" || sessionId)
      response.cookies.set("unihub_pending", "", {
        httpOnly: true,
        secure: origin.startsWith("https://"),
        sameSite: "strict",
        path: "/",
        maxAge: 0,
      });
    if (sessionId)
      response.cookies.set(cookieName, sessionId, {
        httpOnly: true,
        secure: origin.startsWith("https://"),
        sameSite: "strict",
        path: "/",
        maxAge: 8 * 60 * 60,
      });
    if (path === "logout" || upstream.status === 401)
      response.cookies.set(cookieName, "", {
        httpOnly: true,
        secure: origin.startsWith("https://"),
        sameSite: "strict",
        path: "/",
        maxAge: 0,
      });
    return response;
  } catch {
    const response = result(
      {
        error: {
          code: "WORKER_UNREACHABLE",
          message:
            "Không liên lạc được dịch vụ kết nối. Kiểm tra worker đang chạy và CONNECTOR_URL. Chưa có dữ liệu mới.",
        },
      },
      503,
    );
    if (path === "logout")
      response.cookies.set(cookieName, "", {
        httpOnly: true,
        sameSite: "strict",
        path: "/",
        maxAge: 0,
      });
    return response;
  }
}
export { handle as GET, handle as POST };
