import { z } from "zod";
import {
  sessionClient,
  adminClient,
  actor,
  audit,
} from "@/lib/server/supabase";
import { route, body } from "@/lib/server/http";
import { AppError } from "@/lib/server/security";
export const POST = route(async (request, context) => {
  const { action } = await context.params;
  const input = await body(request);
  const client = await sessionClient();
  if (action === "login") {
    const data = z
      .object({ email: z.email(), password: z.string().min(1).max(200) })
      .parse(input);
    const { data: result, error } = await client.auth.signInWithPassword(data);
    if (error || !result.user)
      throw new AppError(
        401,
        "Email hoặc mật khẩu không đúng, hoặc tài khoản chưa được kích hoạt.",
      );
    return { ok: true };
  }
  if (action === "logout") {
    const { error } = await client.auth.signOut();
    if (error) throw new AppError(502, "Không đăng xuất được. Hãy thử lại.");
    return { ok: true };
  }
  if (action === "forgot") {
    const { email } = z.object({ email: z.email() }).parse(input);
    const app = process.env.UNIHUB_APP_URL;
    if (!app) throw new AppError(503, "Chưa cấu hình địa chỉ ứng dụng.");
    const { error } = await client.auth.resetPasswordForEmail(email, {
      redirectTo: `${app}/auth/confirm?next=/reset-password`,
    });
    if (error)
      throw new AppError(
        429,
        "Chưa gửi được yêu cầu. Hãy chờ rồi thử lại hoặc liên hệ quản trị.",
      );
    return {
      ok: true,
      message:
        "Nếu email thuộc tài khoản hợp lệ, hướng dẫn khôi phục sẽ được gửi đến hộp thư.",
    };
  }
  if (action === "password") {
    await actor();
    const { password } = z
      .object({
        password: z.string().min(12, "Mật khẩu tối thiểu 12 ký tự.").max(200),
      })
      .parse(input);
    const { error } = await client.auth.updateUser({ password });
    if (error)
      throw new AppError(
        400,
        "Không đổi được mật khẩu. Liên kết có thể đã hết hạn; hãy yêu cầu lại.",
      );
    return { ok: true };
  }
  if (action === "invite") {
    const a = await actor();
    if (!a.profile.is_global_admin)
      throw new AppError(403, "Cần quyền quản trị tổng.");
    const { email } = z.object({ email: z.email() }).parse(input);
    const { error } = await adminClient().auth.admin.inviteUserByEmail(email, {
      redirectTo: `${process.env.UNIHUB_APP_URL}/auth/confirm?next=/reset-password`,
    });
    if (error)
      throw new AppError(
        400,
        "Không mời được tài khoản. Kiểm tra email, trạng thái tài khoản và cấu hình gửi thư.",
      );
    await audit(a, null, "account.invited", { email });
    return { ok: true };
  }
  throw new AppError(404, "Không tìm thấy thao tác.");
});
