import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AppError, assertOrigin } from "./security";
export function json(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store, max-age=0" },
  });
}
export async function body(request: Request, limit = 100000) {
  if (Number(request.headers.get("content-length")) > limit)
    throw new AppError(413, "Yêu cầu quá lớn.");
  const text = await request.text();
  if (text.length > limit) throw new AppError(413, "Yêu cầu quá lớn.");
  try {
    return JSON.parse(text);
  } catch {
    throw new AppError(400, "Nội dung yêu cầu không hợp lệ.");
  }
}
export function route(
  handler: (request: Request, context: any) => Promise<unknown>,
) {
  return async (request: Request, context: any) => {
    try {
      if (!["GET", "HEAD"].includes(request.method)) assertOrigin(request);
      return json(await handler(request, context));
    } catch (e) {
      if (e instanceof ZodError)
        return json(
          {
            error: e.issues
              .map((i) =>
                i.path.includes("filters")
                  ? "Cấu hình bộ lọc chưa hợp lệ. Kiểm tra số lượng, tên tham số và ánh xạ màn hình."
                  : `${i.path.join(".")}: ${i.message}`,
              )
              .slice(0, 6)
              .join("; "),
          },
          400,
        );
      if (e instanceof AppError) return json({ error: e.message }, e.status);
      return json(
        {
          error:
            "Không hoàn tất được yêu cầu. Vui lòng thử lại hoặc liên hệ quản trị.",
        },
        500,
      );
    }
  };
}
