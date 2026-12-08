import { cellValue, fields, type ColumnKey } from "../student";
import { createHash } from "node:crypto";
import { authorize, dbCheck } from "./supabase";
import { sourceById } from "./source-store";
import { AppError, seal, unseal } from "./security";
import {
  WebsiteClient,
  WebsiteAuthError,
  inspectScreen,
  filterDefinitions,
  websitePage,
  websiteDetail,
  inferredMapping,
} from "./website-client";
import { ZodError } from "zod";
import { websiteSchema } from "../website";
import type { StoredSource, Credentials } from "./connectors";
type Access = Awaited<ReturnType<typeof authorize>>;
export async function primaryWebsite(a: Access) {
  if (!a.unit.student_module)
    throw new AppError(403, "Phân hệ Sinh viên chưa được bật.");
  const { data, error } = await a.admin
    .from("unihub_sources")
    .select("*")
    .eq("institution_id", a.unit.id)
    .eq("is_primary", true)
    .maybeSingle();
  dbCheck(error);
  if (!data || data.kind !== "website")
    throw new AppError(409, "Nguồn chính không phải Website.");
  return data as StoredSource;
}
export async function websiteSource(a: Access, id: string) {
  const source = await sourceById(a, id);
  if (source.kind !== "website")
    throw new AppError(400, "Nguồn không phải Website.");
  return source;
}
export async function resetWebsite(a: Access, source: StoredSource) {
  const removed = await a.admin
    .from("unihub_website_sessions")
    .delete()
    .eq("source_id", source.id)
    .eq("institution_id", a.unit.id);
  dbCheck(removed.error);
  const result = await a.admin
    .from("unihub_sources")
    .update({ last_status: "unconfigured", last_error: null })
    .eq("id", source.id)
    .eq("institution_id", a.unit.id);
  dbCheck(result.error);
}
export async function openWebsite(a: Access, source: StoredSource) {
  if (!source.enabled) throw new AppError(409, "Nguồn Website đang tạm ngừng.");
  const config = {
    ...source.config,
    website: websiteSchema.parse(source.config.website || {}),
  };
  source = { ...source, config };
  if (!config.website.screenEnabled)
    throw new AppError(409, "Màn hình tra cứu sinh viên đang tắt.");
  if (source.last_status === "needs_auth") throw new WebsiteAuthError();
  const acquired = await a.admin.rpc("unihub_website_lease", {
    p_source: source.id,
    p_unit: a.unit.id,
  });
  dbCheck(acquired.error);
  if (!acquired.data)
    throw new AppError(
      429,
      "Nguồn Website đang xử lý một yêu cầu khác. Vui lòng thử lại sau ít giây.",
    );
  const close = async () => {
    await a.admin
      .from("unihub_website_sessions")
      .update({ lease_id: null, lease_until: null })
      .eq("source_id", source.id)
      .eq("institution_id", a.unit.id)
      .eq("lease_id", acquired.data);
  };
  try {
    const context = `${a.unit.id}:${source.id}:session`;
    const fingerprint = createHash("sha256")
      .update(JSON.stringify(source.config) + (source.secret_cipher || ""))
      .digest("hex");
    const { data: session, error } = await a.admin
      .from("unihub_website_sessions")
      .select("*")
      .eq("institution_id", a.unit.id)
      .eq("source_id", source.id)
      .maybeSingle();
    dbCheck(error);
    let cookies: string | undefined;
    if (
      session?.session_cipher &&
      Date.parse(session.expires_at) > Date.now()
    ) {
      const saved = unseal<{ cookies: string; fingerprint: string }>(
        session.session_cipher,
        context,
      );
      const { gridId, filterMode, ...legacyWebsite } = source.config.website;
      const legacyFingerprint = createHash("sha256")
        .update(
          JSON.stringify({ ...source.config, website: legacyWebsite }) +
            (source.secret_cipher || ""),
        )
        .digest("hex");
      if (
        saved.fingerprint === fingerprint ||
        (!gridId &&
          filterMode === "auto" &&
          saved.fingerprint === legacyFingerprint)
      )
        cookies = saved.cookies;
    }
    const client = new WebsiteClient(source, cookies);
    const save = async () => {
      const result = await a.admin.from("unihub_website_sessions").upsert(
        {
          source_id: source.id,
          institution_id: a.unit.id,
          session_cipher: seal(
            { cookies: client.serialize(), fingerprint },
            context,
          ),
          expires_at: new Date(Date.now() + 15 * 60000).toISOString(),
          updated_at: new Date().toISOString(),
        },
        { onConflict: "source_id" },
      );
      dbCheck(result.error);
    };
    const fail = async (e: unknown) => {
      if (e instanceof WebsiteAuthError) {
        await a.admin
          .from("unihub_website_sessions")
          .delete()
          .eq("source_id", source.id)
          .eq("institution_id", a.unit.id);
        await a.admin
          .from("unihub_sources")
          .update({
            last_status: "needs_auth",
            last_error: e.message,
            last_checked_at: new Date().toISOString(),
          })
          .eq("id", source.id)
          .eq("institution_id", a.unit.id);
      }
      if (!(e instanceof WebsiteAuthError)) {
        const message =
          e instanceof AppError
            ? e.message
            : e instanceof ZodError
              ? "Ánh xạ màn hình chưa hợp lệ. Quản trị kiểm tra cấu hình bộ lọc/request."
              : "Không xử lý được màn hình nguồn. Kiểm tra kết nối và ánh xạ.";
        await a.admin
          .from("unihub_sources")
          .update({
            last_status:
              e instanceof ZodError ||
              (e instanceof AppError && e.status === 422)
                ? "mapping_required"
                : "error",
            last_error: message,
            last_checked_at: new Date().toISOString(),
          })
          .eq("id", source.id)
          .eq("institution_id", a.unit.id);
        if (e instanceof ZodError) throw new AppError(422, message);
      }
      throw e;
    };
    try {
      let html: string;
      if (cookies) {
        try {
          html = await client.screen();
        } catch (e) {
          if (!(e instanceof WebsiteAuthError)) throw e;
          html = await client.login(
            unseal<Credentials>(
              source.secret_cipher || "",
              `${a.unit.id}:${source.id}`,
            ),
          );
        }
      } else
        html = await client.login(
          unseal<Credentials>(
            source.secret_cipher || "",
            `${a.unit.id}:${source.id}`,
          ),
        );
      await save();
      const inspection = inspectScreen(html, config.website);
      const mapping = Object.keys(config.mapping).length
        ? config.mapping
        : inspection.mapping;
      source = { ...source, config: { ...config, mapping } };
      return {
        source,
        client,
        html,
        profile: inspection.profile,
        inspection,
        save,
        fail,
        close,
      };
    } catch (e) {
      return await fail(e);
    }
  } catch (e) {
    await close();
    throw e;
  }
}
export async function websiteMetadata(a: Access, source: StoredSource) {
  const w = await openWebsite(a, source);
  try {
    const filters = w.inspection.issues.length
      ? []
      : await filterDefinitions(w.client, w.html, w.profile);
    await w.save();
    const mapping = w.source.config.mapping;
    const ready =
      !w.inspection.issues.length &&
      !!w.profile.dataPath &&
      !!mapping.code &&
      !!(mapping.fullName || (mapping.lastName && mapping.firstName));
    const message = ready
      ? "Đã mở màn hình và nhận diện request/bộ lọc. Cần đối chiếu kết quả nguồn để nghiệm thu dữ liệu."
      : w.inspection.issues.join(" ") ||
        "Đã mở màn hình; chưa đủ ánh xạ request hoặc trường sinh viên. Quản trị cần hoàn thiện ánh xạ kỹ thuật.";
    const status = await a.admin
      .from("unihub_sources")
      .update({
        last_status: ready ? "connected" : "mapping_required",
        last_error: ready ? null : message,
        last_checked_at: new Date().toISOString(),
      })
      .eq("id", source.id)
      .eq("institution_id", a.unit.id);
    dbCheck(status.error);
    return {
      detailAvailable: !!w.profile.detailPath,
      mode: "website" as const,
      source: { id: source.id, name: source.name },
      screenPath: w.profile.screenPath,
      filters,
      discovery: {
        gridId: w.inspection.gridId,
        filterCount: w.profile.filters.length,
        filterOrigin: w.inspection.filterOrigin,
        issues: w.inspection.issues,
      },
      ready,
      message,
      fetchedAt: new Date().toISOString(),
    };
  } catch (e) {
    return await w.fail(e);
  } finally {
    await w.close();
  }
}
export async function queryWebsite(
  a: Access,
  source: StoredSource,
  filters: Record<string, string>,
  page: number,
  pageSize: number,
) {
  const w = await openWebsite(a, source);
  try {
    requireScreenMapping(w);
    const result = await websitePage(
      w.client,
      w.html,
      w.profile,
      w.source.config,
      filters,
      page,
      pageSize,
    );
    await w.save();
    return result;
  } catch (e) {
    return await w.fail(e);
  } finally {
    await w.close();
  }
}
export async function exportWebsite(
  a: Access,
  source: StoredSource,
  filters: Record<string, string>,
  columns?: string[],
) {
  const w = await openWebsite(a, source);
  try {
    requireScreenMapping(w);
    const started = Date.now(),
      rows: Awaited<ReturnType<typeof websitePage>>["students"] = [],
      ids = new Set<string>();
    let total: number | undefined;
    for (let page = 1; ; page++) {
      if (Date.now() - started > 40000)
        throw new AppError(
          504,
          "Xuất Website vượt thời gian cho phép. Hãy thu hẹp bộ lọc.",
        );
      const result = await websitePage(
        w.client,
        w.html,
        w.profile,
        w.source.config,
        filters,
        page,
        100,
      );
      if (total === undefined) total = result.total;
      if (total > 20000)
        throw new AppError(
          413,
          "Kết quả vượt 20.000 hồ sơ/lần xuất. Hãy thu hẹp bộ lọc.",
        );
      if (total !== result.total)
        throw new AppError(
          422,
          "Tổng kết quả thay đổi trong khi xuất. Hãy tìm lại.",
        );
      for (let student of result.students) {
        if (
          w.profile.detailPath &&
          (columns || fields.map((f) => f.key)).some(
            (k) => !cellValue(student, k as ColumnKey),
          )
        ) {
          if (Date.now() - started > 40000)
            throw new AppError(
              504,
              "Bổ sung hồ sơ chi tiết vượt thời gian. Hãy thu hẹp bộ lọc.",
            );
          const detail = await websiteDetail(
            w.client,
            w.html,
            w.profile,
            w.source.config,
            student.code,
          );
          student = {
            ...student,
            ...Object.fromEntries(
              Object.entries(detail.student).filter(
                ([key, value]) => key !== "extra" && value !== "",
              ),
            ),
            extra: { ...student.extra, ...detail.student.extra },
          };
        }
        const key = student.code.toLowerCase();
        if (ids.has(key))
          throw new AppError(
            422,
            "Nguồn lặp trang hoặc trùng mã. Chưa xuất file.",
          );
        ids.add(key);
        rows.push(student);
      }
      if (rows.length > total)
        throw new AppError(422, "Nguồn trả vượt tổng kết quả.");
      if (rows.length === total) break;
      if (!result.students.length)
        throw new AppError(422, "Nguồn chưa trả đủ kết quả để xuất.");
    }
    await w.save();
    return { students: rows, fetchedAt: new Date().toISOString() };
  } catch (e) {
    return await w.fail(e);
  } finally {
    await w.close();
  }
}

export async function detailWebsite(
  a: Access,
  source: StoredSource,
  code: string,
) {
  const w = await openWebsite(a, source);
  try {
    requireScreenMapping(w);
    const result = await websiteDetail(
      w.client,
      w.html,
      w.profile,
      w.source.config,
      code,
    );
    await w.save();
    return result;
  } catch (e) {
    return await w.fail(e);
  } finally {
    await w.close();
  }
}

function requireScreenMapping(w: Awaited<ReturnType<typeof openWebsite>>) {
  if (w.inspection.issues.length)
    throw new AppError(422, w.inspection.issues.join(" "));
}
