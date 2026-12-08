import { z } from "zod";
import { authorize, dbCheck, audit } from "@/lib/server/supabase";
import { route, body } from "@/lib/server/http";
import { AppError } from "@/lib/server/security";
export const GET = route(async (_, context) => {
  const { id } = await context.params;
  const a = await authorize(id, "manage", true);
  const { data, error } = await a.admin
    .from("unihub_memberships")
    .select("*")
    .eq("institution_id", id);
  dbCheck(error);
  const ids = (data || []).map((m) => m.user_id);
  const profiles = ids.length
    ? await a.admin
        .from("unihub_profiles")
        .select("id,email,display_name")
        .in("id", ids)
    : { data: [], error: null };
  dbCheck(profiles.error);
  return {
    members: (data || []).map((m) => ({
      ...m,
      profile: profiles.data?.find((p) => p.id === m.user_id),
    })),
  };
});
export const POST = route(async (request, context) => {
  const { id } = await context.params;
  const a = await authorize(id, "manage");
  const input = z
    .object({
      email: z.email(),
      role: z.enum(["viewer", "unit_admin"]),
      can_export: z.boolean(),
    })
    .strict()
    .parse(await body(request));
  const found = await a.admin.rpc("unihub_user_by_email", {
    p_email: input.email,
  });
  dbCheck(found.error);
  if (!found.data)
    throw new AppError(
      404,
      "Tài khoản chưa tồn tại. Quản trị tổng cần mời tài khoản trước.",
    );
  const { error } = await a.admin
    .from("unihub_memberships")
    .upsert({
      institution_id: id,
      user_id: found.data,
      role: input.role,
      can_export: input.can_export,
    });
  dbCheck(error);
  await audit(a, id, "membership.saved", {
    user_id: found.data,
    role: input.role,
    can_export: input.can_export,
  });
  return { ok: true };
});
export const DELETE = route(async (request, context) => {
  const { id } = await context.params;
  const a = await authorize(id, "manage");
  const { user_id } = z
    .object({ user_id: z.uuid() })
    .parse(await body(request));
  if (user_id === a.user.id)
    throw new AppError(400, "Không tự thu hồi quyền của chính mình tại đây.");
  const { error } = await a.admin
    .from("unihub_memberships")
    .delete()
    .eq("institution_id", id)
    .eq("user_id", user_id);
  dbCheck(error);
  await audit(a, id, "membership.removed", { user_id });
  return { ok: true };
});
