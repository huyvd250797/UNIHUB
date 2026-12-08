import { z } from "zod";
import { route, body } from "@/lib/server/http";
import { authorize, audit } from "@/lib/server/supabase";
import {
  detailWebsite,
  primaryWebsite,
  websiteMetadata,
  queryWebsite,
  exportWebsite,
} from "@/lib/server/website-store";
import { websiteQuerySchema } from "@/lib/website";
import { AppError } from "@/lib/server/security";
export const maxDuration = 60;
export const POST = route(async (request, context) => {
  const { id, action } = await context.params;
  if (!["metadata", "search", "export", "detail"].includes(action))
    throw new AppError(404, "Không có thao tác Website này.");
  const a = await authorize(id, action === "export" ? "export" : "view");
  const source = await primaryWebsite(a);
  const raw = await body(request);
  if (action === "detail") {
    const { code } = z
      .object({ code: z.string().min(1).max(200) })
      .strict()
      .parse(raw);
    const result = await detailWebsite(a, source, code);
    await audit(a, id, "website.detail", { source_id: source.id });
    return result;
  }
  const input = websiteQuerySchema.parse(raw);
  if (action === "metadata") return websiteMetadata(a, source);
  const result =
    action === "search"
      ? await queryWebsite(a, source, input.filters, input.page, input.pageSize)
      : await exportWebsite(a, source, input.filters, input.columns);
  await audit(a, id, `website.${action}`, {
    source_id: source.id,
    count: result.students.length,
    ...("page" in result ? { page: result.page } : {}),
  });
  return { ...result, source: { id: source.id, name: source.name } };
});
