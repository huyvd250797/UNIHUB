import { actor, adminClient, dbCheck, audit } from "@/lib/server/supabase";
import { institutionSchema } from "@/lib/portal";
import { route, body } from "@/lib/server/http";
import { AppError } from "@/lib/server/security";
export const POST = route(async (request) => {
  const a = await actor();
  if (!a.profile.is_global_admin)
    throw new AppError(403, "Cần quyền quản trị tổng để tạo đơn vị.");
  const data = institutionSchema.parse(await body(request));
  const { data: unit, error } = await adminClient()
    .from("unihub_institutions")
    .insert(data)
    .select("*")
    .single();
  if (error?.code === "23505")
    throw new AppError(409, "Mã đường dẫn đơn vị đã được sử dụng.");
  dbCheck(error);
  await audit(a, unit.id, "institution.created", { code: unit.code });
  return { unit };
});
