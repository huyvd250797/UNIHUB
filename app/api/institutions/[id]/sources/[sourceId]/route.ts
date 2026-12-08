import { authorize } from "@/lib/server/supabase";
import { route, body } from "@/lib/server/http";
import { saveSource, sourceById } from "@/lib/server/source-store";
export const PATCH = route(async (request, context) => {
  const { id, sourceId } = await context.params;
  const a = await authorize(id, "manage");
  await sourceById(a, sourceId);
  return saveSource(a, sourceId, await body(request));
});
