import { authorize, audit } from "@/lib/server/supabase";
import { route } from "@/lib/server/http";
import { primaryStudents } from "@/lib/server/source-store";
export const maxDuration = 60;
export const GET = route(async (_, context) => {
  const { id } = await context.params;
  const a = await authorize(id);
  const result = await primaryStudents(a);
  await audit(a, id, "students.read", {
    source_id: result.source.id,
    count: result.students.length,
  });
  return result;
});
