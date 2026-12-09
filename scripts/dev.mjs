import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
if (!existsSync(".env.local")) {
  console.error("Chạy npm run setup trước.");
  process.exit(1);
}
const worker = spawn(
  process.execPath,
  ["--env-file=.env.local", "--import", "tsx", "worker/server.ts"],
  { stdio: "inherit" },
);
const web = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "dev"],
  { stdio: "inherit" },
);
let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  worker.kill();
  web.kill();
  process.exitCode = code;
}
worker.on("exit", (code) => stop(code ?? 1));
web.on("exit", (code) => stop(code ?? 1));
process.on("SIGINT", () => stop());
process.on("SIGTERM", () => stop());
