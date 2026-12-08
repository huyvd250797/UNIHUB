import { authorize, dbCheck, audit } from "@/lib/server/supabase";
import { institutionSchema } from "@/lib/portal";
import { route, body } from "@/lib/server/http";
import { AppError } from "@/lib/server/security";
export const PATCH = route(async (request, context) => {
  const { id } = await context.params;
  const a = await authorize(id, "manage", true);
  const data = institutionSchema.parse(await body(request));
  if (
    !a.profile.is_global_admin &&
    (data.slug !== a.unit.slug || data.active !== a.unit.active)
  )
    throw new AppError(
      403,
      "Chỉ quản trị tổng được đổi mã đường dẫn hoặc trạng thái hoạt động của đơn vị.",
    );
  const { error } = await a.admin
    .from("unihub_institutions")
    .update(data)
    .eq("id", id);
  if (error?.code === "23505")
    throw new AppError(409, "Mã đường dẫn đã được sử dụng.");
  dbCheck(error);
  await audit(a, id, "institution.updated", { code: data.code });
  return { ok: true };
});
