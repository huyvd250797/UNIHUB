import { randomBytes } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";
if (existsSync(".env.local"))
  console.log("Đã có .env.local, giữ nguyên cấu hình.");
else {
  writeFileSync(
    ".env.local",
    `CONNECTOR_URL=http://127.0.0.1:4100\nCONNECTOR_API_KEY=${randomBytes(32).toString("base64url")}\nAPP_ORIGIN=http://localhost:3000\nWORKER_HOST=127.0.0.1\nWORKER_PORT=4100\n`,
    { mode: 0o600 },
  );
  console.log(
    "Đã tạo cấu hình local. Chạy npx playwright install chromium, sau đó npm run dev.",
  );
}
