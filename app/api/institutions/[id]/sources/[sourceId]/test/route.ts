import { authorize, audit, dbCheck } from "@/lib/server/supabase";
import { route } from "@/lib/server/http";
import { sourceById, hostRules } from "@/lib/server/source-store";
import { readSource } from "@/lib/server/connectors";
import { unseal, AppError } from "@/lib/server/security";
export const maxDuration = 60;
export const POST = route(async (_, context) => {
  const { id, sourceId } = await context.params;
  const a = await authorize(id, "manage");
  const source = await sourceById(a, sourceId);
  try {
    const preview = await readSource(
      source,
      source.secret_cipher
        ? unseal(source.secret_cipher, `${id}:${sourceId}`)
        : {},
      true,
      await hostRules(a),
    );
    const at = new Date().toISOString();
    const { error } = await a.admin
      .from("unihub_sources")
      .update({
        last_status: "connected",
        last_checked_at: at,
        last_error: null,
      })
      .eq("id", sourceId)
      .eq("institution_id", id);
    dbCheck(error);
    await audit(a, id, "source.tested", {
      source_id: sourceId,
      preview_count: preview.length,
    });
    return { preview, checkedAt: at };
  } catch (e) {
    await a.admin
      .from("unihub_sources")
      .update({
        last_status: "error",
        last_checked_at: new Date().toISOString(),
        last_error:
          e instanceof AppError ? e.message : "Không kết nối được nguồn.",
      })
      .eq("id", sourceId)
      .eq("institution_id", id);
    throw e;
  }
});
