import { configState } from "@/lib/server/config";
import { actor, adminClient, dbCheck } from "@/lib/server/supabase";
import { json, route } from "@/lib/server/http";
import { AppError } from "@/lib/server/security";
export const dynamic = "force-dynamic";
export const GET = route(async () => {
  const state = configState();
  if (!state.ready)
    return {
      mode: "setup",
      demoEnabled: state.demoEnabled,
      missing: state.missing,
      user: null,
      institutions: [],
    };
  let a;
  try {
    a = await actor();
  } catch (e) {
    if (e instanceof AppError && e.status === 401)
      return {
        mode: "live",
        demoEnabled: state.demoEnabled,
        user: null,
        institutions: [],
      };
    throw e;
  }
  const { data: units, error } = await a.client
    .from("unihub_institutions")
    .select("*")
    .order("name");
  dbCheck(error);
  const { data: members, error: me } = await a.client
    .from("unihub_memberships")
    .select("*")
    .eq("user_id", a.user.id);
  dbCheck(me);
  const ids = (units || []).map((u) => u.id);
  const sources = ids.length
    ? await adminClient()
        .from("unihub_sources")
        .select("institution_id,name,last_status,enabled")
        .in("institution_id", ids)
        .eq("is_primary", true)
    : { data: [], error: null };
  dbCheck(sources.error);
  return {
    mode: "live",
    demoEnabled: state.demoEnabled,
    user: {
      id: a.user.id,
      email: a.user.email || "",
      name: a.profile.display_name || "",
      global_admin: a.profile.is_global_admin,
    },
    institutions: (units || []).map((u) => {
      const m = members?.find((x) => x.institution_id === u.id);
      const s = sources.data?.find((x) => x.institution_id === u.id);
      return {
        ...u,
        role: a.profile.is_global_admin ? "global_admin" : m?.role || "viewer",
        can_export:
          !!a.profile.is_global_admin ||
          m?.role === "unit_admin" ||
          !!m?.can_export,
        source_name: s?.name,
        connection_status: s
          ? !s.enabled
            ? "disabled"
            : s.last_status
          : "unconfigured",
      };
    }),
  };
});
