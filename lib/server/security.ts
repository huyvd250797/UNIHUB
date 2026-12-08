import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
export class AppError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
function encryptionKey() {
  const key = Buffer.from(process.env.UNIHUB_ENCRYPTION_KEY || "", "base64");
  if (key.length !== 32)
    throw new AppError(
      503,
      "Khóa mã hóa nguồn chưa hợp lệ. Cần cấu hình UNIHUB_ENCRYPTION_KEY (32 byte base64).",
    );
  return key;
}
export function seal(value: unknown, context: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  cipher.setAAD(Buffer.from(context));
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify(value), "utf8"),
    cipher.final(),
  ]);
  return [iv, cipher.getAuthTag(), encrypted]
    .map((v) => v.toString("base64url"))
    .join(".");
}
export function unseal<T>(value: string, context: string): T {
  try {
    const [iv, tag, text] = value
      .split(".")
      .map((s) => Buffer.from(s, "base64url"));
    const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), iv);
    decipher.setAAD(Buffer.from(context));
    decipher.setAuthTag(tag);
    return JSON.parse(
      Buffer.concat([decipher.update(text), decipher.final()]).toString("utf8"),
    );
  } catch {
    throw new AppError(
      503,
      "Không đọc được thông tin xác thực nguồn. Kiểm tra khóa mã hóa hoặc cập nhật lại thông tin kết nối.",
    );
  }
}
export function assertOrigin(request: Request) {
  const expected = new URL(process.env.UNIHUB_APP_URL || request.url).origin;
  if (request.headers.get("origin") !== expected)
    throw new AppError(403, "Yêu cầu không hợp lệ. Vui lòng mở lại từ UNIHUB.");
}
export function isPrivateAddress(address: string): boolean {
  const a = address.toLowerCase();
  if (a.includes(":")) {
    if (a.startsWith("::ffff:"))
      return a.slice(7).includes(":") || isPrivateAddress(a.slice(7));
    return (
      a === "::" ||
      a === "::1" ||
      a.startsWith("fc") ||
      a.startsWith("fd") ||
      /^fe[89ab]/.test(a) ||
      a.startsWith("ff") ||
      a.startsWith("2001:db8")
    );
  }
  const p = a.split(".").map(Number);
  return (
    p[0] === 0 ||
    p[0] === 10 ||
    p[0] === 127 ||
    p[0] >= 224 ||
    (p[0] === 169 && p[1] === 254) ||
    (p[0] === 172 && p[1] >= 16 && p[1] <= 31) ||
    (p[0] === 192 && p[1] === 168) ||
    (p[0] === 100 && p[1] >= 64 && p[1] <= 127)
  );
}
export type HostRule = { kind: "api" | "db"; hostname: string; allow_private: boolean };
export function normalizeHost(value: string) {
  const host = value.trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (!host || host.length > 253 || (!isIP(host) && !/^(?=.{1,253}$)[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/.test(host)))
    throw new AppError(400, "Nhập hostname hoặc IP, không gồm giao thức, cổng hay đường dẫn.");
  return host;
}
export async function assertAllowedHost(host: string, kind: "api" | "db", rules: HostRule[] = []) {
  const normalized = normalizeHost(host);
  const rule = rules.find(r => r.kind === kind && r.hostname === normalized);
  if (!rule) throw new AppError(400, "Host nguồn chưa được cho phép. Quản trị tổng thêm host trong Nguồn dữ liệu → Host được phép của đơn vị.");
  if (normalized === "169.254.169.254" || normalized === "metadata.google.internal")
    throw new AppError(400, "Host nguồn không được phép.");
  const addresses = isIP(normalized) ? [{ address: normalized }] : await lookup(normalized, { all: true });
  if (!addresses.length) throw new AppError(400, "Không phân giải được host nguồn.");
  if (addresses.some(v => v.address === "169.254.169.254")) throw new AppError(400, "Host nguồn không được phép.");
  if (!rule.allow_private && addresses.some(v => isPrivateAddress(v.address)))
    throw new AppError(400, "Nguồn dùng địa chỉ mạng nội bộ. Quản trị tổng cần cho phép mạng nội bộ cho host này trong app; máy chủ vẫn cần có đường kết nối.");
  return rule;
}
export function safeIdentifier(s: string) {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(s))
    throw new AppError(400, "Tên schema, view hoặc cột không hợp lệ.");
  return s;
}
export function sourceFailure(error: unknown) {
  return error instanceof AppError
    ? error
    : new AppError(
        502,
        "Không đọc được nguồn dữ liệu. Kiểm tra host, quyền đọc, TLS, thông tin xác thực và ánh xạ cột.",
      );
}
