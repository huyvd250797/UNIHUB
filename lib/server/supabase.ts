import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { AppError } from "./security";
export async function sessionClient() {
  const store = await cookies();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
    key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new AppError(503, "Chưa cấu hình dịch vụ tài khoản.");
  return createServerClient(url, key, {
    cookieOptions: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.UNIHUB_APP_URL?.startsWith("https://") ?? true,
      path: "/",
    },
    cookies: {
      getAll: () => store.getAll(),
      setAll: (all) => {
        try {
          all.forEach(({ name, value, options }) =>
            store.set(name, value, options),
          );
        } catch {
          /* Server components refresh through proxy. */
        }
      },
    },
  });
}
export function adminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
    key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key)
    throw new AppError(503, "Chưa cấu hình kho quản lý đơn vị.");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
export function dbCheck(error: { message: string } | null) {
  if (error)
    throw new AppError(
      503,
      "Không truy cập được kho cấu hình. Kiểm tra migration và cấu hình Supabase.",
    );
}
export async function actor() {
  const client = await sessionClient();
  const {
    data: { user },
    error,
  } = await client.auth.getUser();
  if (error || !user)
    throw new AppError(401, "Vui lòng đăng nhập để tiếp tục.");
  const { data: profile, error: profileError } = await client
    .from("unihub_profiles")
    .select("id,email,display_name,is_global_admin")
    .eq("id", user.id)
    .single();
  dbCheck(profileError);
  if (!profile) throw new AppError(403, "Tài khoản chưa có hồ sơ truy cập.");
  return { client, user, profile };
}
export async function authorize(
  institutionId: string,
  permission: "view" | "export" | "manage" = "view",
  allowInactive = false,
) {
  const a = await actor();
  const admin = adminClient();
  const { data: unit, error } = await admin
    .from("unihub_institutions")
    .select("*")
    .eq("id", institutionId)
    .single();
  dbCheck(error);
  if (!unit) throw new AppError(404, "Không tìm thấy đơn vị.");
  const { data: member, error: memberError } = await admin
    .from("unihub_memberships")
    .select("*")
    .eq("institution_id", institutionId)
    .eq("user_id", a.user.id)
    .maybeSingle();
  dbCheck(memberError);
  const global = a.profile.is_global_admin;
  const manager = global || member?.role === "unit_admin";
  if (!global && !member)
    throw new AppError(403, "Tài khoản không được cấp quyền tại đơn vị này.");
  if (!unit.active && !(allowInactive && manager))
    throw new AppError(403, "Đơn vị đang tạm ngừng.");
  if (permission === "manage" && !manager)
    throw new AppError(403, "Cần quyền quản trị đơn vị.");
  if (permission === "export" && !manager && !member?.can_export)
    throw new AppError(403, "Tài khoản chưa được cấp quyền xuất dữ liệu.");
  return {
    ...a,
    admin,
    unit,
    member,
    manager,
    canExport: manager || !!member?.can_export,
  };
}
export async function audit(
  a: { user: { id: string } },
  institutionId: string | null,
  action: string,
  details: Record<string, unknown> = {},
) {
  const { error } = await adminClient()
    .from("unihub_audit_log")
    .insert({
      institution_id: institutionId,
      actor_id: a.user.id,
      action,
      details,
    });
  dbCheck(error);
}
