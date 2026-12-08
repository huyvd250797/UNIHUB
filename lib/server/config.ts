export function configState() {
  const keys = [
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
    "UNIHUB_ENCRYPTION_KEY",
    "UNIHUB_APP_URL",
  ];
  const missing = keys.filter((k) => !process.env[k]);
  return {
    ready: missing.length === 0,
    missing,
    demoEnabled:
      process.env.NEXT_PUBLIC_UNIHUB_ENABLE_DEMO === "true" ||
      (!process.env.NEXT_PUBLIC_SUPABASE_URL &&
        process.env.NEXT_PUBLIC_UNIHUB_ENABLE_DEMO !== "false"),
  };
}
