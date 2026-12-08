import { NextResponse, type NextRequest } from "next/server";
import { sessionClient } from "@/lib/server/supabase";
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const token_hash = url.searchParams.get("token_hash"),
    type = url.searchParams.get("type");
  const destination = new URL(
    "/login",
    process.env.UNIHUB_APP_URL || url.origin,
  );
  if (token_hash && ["recovery", "invite", "email"].includes(type || "")) {
    const client = await sessionClient();
    const { error } = await client.auth.verifyOtp({
      token_hash,
      type: type as "recovery" | "invite" | "email",
    });
    if (!error) {
      destination.pathname = type === "email" ? "/" : "/reset-password";
      return NextResponse.redirect(destination);
    }
  }
  const code = url.searchParams.get("code");
  if (code) {
    const client = await sessionClient();
    const { error } = await client.auth.exchangeCodeForSession(code);
    if (!error) {
      destination.pathname = "/reset-password";
      return NextResponse.redirect(destination);
    }
  }
  destination.searchParams.set(
    "error",
    "Liên kết không hợp lệ hoặc đã hết hạn.",
  );
  return NextResponse.redirect(destination);
}
