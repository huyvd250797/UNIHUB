import { randomUUID } from "node:crypto";
import { authorize, dbCheck } from "@/lib/server/supabase";
import { route, body } from "@/lib/server/http";
import { publicSource, saveSource } from "@/lib/server/source-store";
export const GET = route(async (_, context) => {
  const { id } = await context.params;
  const a = await authorize(id, "manage", true);
  const { data, error } = await a.admin
    .from("unihub_sources")
    .select("*")
    .eq("institution_id", id)
    .order("created_at");
  dbCheck(error);
  return { sources: (data || []).map(publicSource) };
});
export const POST = route(async (request, context) => {
  const { id } = await context.params;
  const a = await authorize(id, "manage");
  return saveSource(a, randomUUID(), await body(request));
});
