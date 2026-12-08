import { notFound, redirect } from "next/navigation";
import { actor, authorize, dbCheck } from "@/lib/server/supabase";
import { configState } from "@/lib/server/config";
import { demoInstitutions } from "@/lib/portal";
import { AppError } from "@/lib/server/security";
export const dynamic = "force-dynamic";
export default async function UnitLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ unit: string }>;
}) {
  const { unit } = await params;
  const state = configState();
  if (demoInstitutions.some((u) => u.slug === unit)) {
    if (!state.demoEnabled) notFound();
    return children;
  }
  if (!state.ready) redirect("/");
  let a;
  try {
    a = await actor();
  } catch (e) {
    if (e instanceof AppError && e.status === 401) redirect("/login");
    throw e;
  }
  const { data, error } = await a.client
    .from("unihub_institutions")
    .select("id")
    .eq("slug", unit)
    .maybeSingle();
  dbCheck(error);
  if (!data) notFound();
  try {
    await authorize(data.id, "view", true);
  } catch (e) {
    if (e instanceof AppError && [403, 404].includes(e.status)) notFound();
    throw e;
  }
  return children;
}
