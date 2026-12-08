import { authorize, dbCheck } from "@/lib/server/supabase";
import { route } from "@/lib/server/http";
export const GET = route(async (_, context) => {
  const { id } = await context.params;
  const a = await authorize(id, "manage", true);
  const { data, error } = await a.admin
    .from("unihub_audit_log")
    .select("id,actor_id,action,details,created_at")
    .eq("institution_id", id)
    .order("created_at", { ascending: false })
    .limit(100);
  dbCheck(error);
  return { events: data || [] };
});
