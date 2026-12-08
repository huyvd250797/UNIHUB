import { z } from "zod";
import { authorize, audit } from "@/lib/server/supabase";
import { route, body } from "@/lib/server/http";
import { primaryStudents } from "@/lib/server/source-store";
import {
  filterStudents,
  blankFilters,
  allColumns,
  type Filters,
  type ColumnKey,
} from "@/lib/student";
import { AppError } from "@/lib/server/security";
export const maxDuration = 60;
export const POST = route(async (request, context) => {
  const { id } = await context.params;
  const a = await authorize(id, "export");
  const raw = await body(request, 5 * 1024 * 1024);
  if (raw && typeof raw === "object" && raw.local === true) {
    const local = z
      .object({
        local: z.literal(true),
        count: z.number().int().min(1).max(20000),
        columns: z.number().int().min(1).max(150),
      })
      .strict()
      .parse(raw);
    await audit(a, id, "students.local_export_requested", {
      count: local.count,
      columns: local.columns,
    });
    return { ok: true };
  }
  const data = z
    .object({
      scope: z.enum(["all", "filtered", "selected", "single"]),
      codes: z.array(z.string().max(200)).max(20000),
      columns: z.array(z.string().max(150)).min(1).max(150),
      filters: z.record(z.string(), z.string().max(2000)),
    })
    .strict()
    .parse(raw);
  const result = await primaryStudents(a);
  const allowed = allColumns(result.students);
  if (data.columns.some((c) => !allowed.includes(c as ColumnKey)))
    throw new AppError(400, "Cột xuất không thuộc dữ liệu nguồn.");
  const filters = {
    ...blankFilters,
    ...Object.fromEntries(
      Object.keys(blankFilters).map((k) => [k, data.filters[k] || ""]),
    ),
  } as Filters;
  const students =
    data.scope === "all"
      ? result.students
      : data.scope === "filtered"
        ? filterStudents(result.students, filters)
        : result.students.filter((s) => data.codes.includes(s.code));
  await audit(a, id, "students.export_requested", {
    count: students.length,
    columns: data.columns.length,
    scope: data.scope,
    source_id: result.source.id,
  });
  return { students, fetchedAt: result.fetchedAt };
});
