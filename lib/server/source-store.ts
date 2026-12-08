import { sourceSchema, type SourcePublic } from "../portal";
import { authorize, dbCheck, audit } from "./supabase";
import { seal, unseal, AppError } from "./security";
import {
  validateMapping,
  readSource,
  type StoredSource,
  type Credentials,
} from "./connectors";
export function publicSource(row: any): SourcePublic {
  const { secret_cipher, ...safe } = row;
  return { ...safe, has_secret: !!secret_cipher };
}
export async function saveSource(
  a: Awaited<ReturnType<typeof authorize>>,
  id: string,
  input: unknown,
) {
  const data = sourceSchema.parse(input);
  if (data.kind !== "website") validateMapping(data.config, data.kind);
  else if (Object.keys(data.config.mapping).length)
    validateMapping(data.config, "api");
  if (data.is_primary && !data.enabled)
    throw new AppError(400, "Nguồn chính phải đang được bật.");
  const { data: existing, error } = await a.admin
    .from("unihub_sources")
    .select("*")
    .eq("institution_id", a.unit.id)
    .eq("id", id)
    .maybeSingle();
  dbCheck(error);
  let cipher: string | null = null;
  const supplied = data.secret;
  const changingKind = existing && existing.kind !== data.kind;
  const old =
    existing?.secret_cipher && !changingKind
      ? unseal<Credentials>(existing.secret_cipher, `${a.unit.id}:${id}`)
      : {};
  const merged = {
    ...old,
    ...Object.fromEntries(
      Object.entries(supplied || {}).filter(
        ([, v]) => v !== "" && v !== undefined,
      ),
    ),
  };
  if (changingKind && Object.keys(merged).length === 0 && data.kind !== "api")
    throw new AppError(
      400,
      "Khi đổi loại nguồn, cần nhập lại thông tin xác thực.",
    );
  if (data.kind === "website" && (!merged.username || !merged.password))
    throw new AppError(400, "Cần username và password cho nguồn Website.");
  if (Object.keys(merged).length || changingKind)
    cipher = seal(merged, `${a.unit.id}:${id}`);
  const { data: records, error: countError } = await a.admin
    .from("unihub_sources")
    .select("id")
    .eq("institution_id", a.unit.id);
  dbCheck(countError);
  if (!records?.length) data.is_primary = true;
  const { secret, ...metadata } = data;
  const saved = await a.admin.rpc("unihub_save_source", {
    p_id: id,
    p_unit: a.unit.id,
    p_actor: a.user.id,
    p_data: metadata,
    p_cipher: cipher,
  });
  if (saved.error?.code === "23505")
    throw new AppError(409, "Tên nguồn đã tồn tại trong đơn vị.");
  dbCheck(saved.error);
  if (data.kind === "website" || existing?.kind === "website") {
    const cleared = await a.admin
      .from("unihub_website_sessions")
      .delete()
      .eq("source_id", id)
      .eq("institution_id", a.unit.id);
    dbCheck(cleared.error);
  }
  return { ok: true, id };
}
export async function sourceById(
  a: Awaited<ReturnType<typeof authorize>>,
  id: string,
) {
  const { data, error } = await a.admin
    .from("unihub_sources")
    .select("*")
    .eq("institution_id", a.unit.id)
    .eq("id", id)
    .single();
  dbCheck(error);
  if (!data) throw new AppError(404, "Không tìm thấy nguồn của đơn vị này.");
  return data as StoredSource;
}
export async function primaryStudents(
  a: Awaited<ReturnType<typeof authorize>>,
) {
  if (!a.unit.student_module)
    throw new AppError(403, "Phân hệ Sinh viên chưa được bật cho đơn vị.");
  const { data, error } = await a.admin
    .from("unihub_sources")
    .select("*")
    .eq("institution_id", a.unit.id)
    .eq("is_primary", true)
    .maybeSingle();
  dbCheck(error);
  if (!data)
    throw new AppError(
      409,
      "Đơn vị chưa cấu hình nguồn chính. Quản trị đơn vị cần thêm nguồn dữ liệu.",
    );
  if (!data.enabled) throw new AppError(409, "Nguồn chính đang tạm ngừng.");
  const source = data as StoredSource;
  if (source.kind === "website")
    return {
      students: [],
      source: { id: source.id, name: source.name, kind: source.kind },
      fetchedAt: new Date().toISOString(),
      mode: "website" as const,
    };
  try {
    const students = await readSource(
      source,
      source.secret_cipher
        ? unseal(source.secret_cipher, `${a.unit.id}:${source.id}`)
        : {},
      false,
      await hostRules(a),
    );
    const at = new Date().toISOString();
    const result = await a.admin
      .from("unihub_sources")
      .update({
        last_status: "connected",
        last_checked_at: at,
        last_error: null,
      })
      .eq("id", source.id)
      .eq("institution_id", a.unit.id);
    dbCheck(result.error);
    return {
      students,
      source: { id: source.id, name: source.name, kind: source.kind },
      fetchedAt: at,
    };
  } catch (e) {
    const message =
      e instanceof AppError ? e.message : "Không đọc được dữ liệu nguồn.";
    await a.admin
      .from("unihub_sources")
      .update({
        last_status: "error",
        last_checked_at: new Date().toISOString(),
        last_error: message,
      })
      .eq("id", source.id)
      .eq("institution_id", a.unit.id);
    throw e;
  }
}

export async function hostRules(a: Awaited<ReturnType<typeof authorize>>) {
  const { data, error } = await a.admin
    .from("unihub_host_rules")
    .select("kind,hostname,allow_private")
    .eq("institution_id", a.unit.id);
  dbCheck(error);
  return data || [];
}
