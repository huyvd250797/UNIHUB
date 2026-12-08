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
  let a = address.toLowerCase();
  if (isIP(a) === 6) a = new URL(`http://[${a}]/`).hostname.slice(1, -1);
  if (a.includes(":")) {
    if (a.startsWith("::ffff:")) {
      const tail = a.slice(7);
      if (tail.includes(".")) return isPrivateAddress(tail);
      const p = tail.split(":");
      if (p.length !== 2) return true;
      const n = parseInt(p[0], 16) * 65536 + parseInt(p[1], 16);
      return isPrivateAddress(
        [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join("."),
      );
    }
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
export function normalizeHost(value: string) {
  const host = value
    .trim()
    .toLowerCase()
    .replace(/^\[|\]$/g, "");
  if (
    !host ||
    host.length > 253 ||
    (!isIP(host) && !/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/.test(host))
  )
    throw new AppError(
      400,
      "Hostname/IP không hợp lệ. Không nhập giao thức, cổng hoặc đường dẫn vào ô hostname.",
    );
  return isIP(host) === 6
    ? new URL(`http://[${host}]/`).hostname.slice(1, -1)
    : host;
}
export function localSourceDevelopment() {
  try {
    const app = new URL(process.env.UNIHUB_APP_URL || "");
    return (
      app.protocol === "http:" &&
      ["localhost", "127.0.0.1", "[::1]"].includes(app.hostname)
    );
  } catch {
    return false;
  }
}
export function blockedSourceAddress(address: string) {
  let a = address.toLowerCase();
  if (isIP(a) === 6) a = new URL(`http://[${a}]/`).hostname.slice(1, -1);
  if (a.startsWith("::ffff:")) {
    const suffix = a.slice(7);
    if (suffix.includes(".")) return blockedSourceAddress(suffix);
    const parts = suffix.split(":");
    if (parts.length === 2) {
      const n = parseInt(parts[0], 16) * 65536 + parseInt(parts[1], 16);
      return blockedSourceAddress(
        [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join("."),
      );
    }
    return true;
  }
  if (a.includes(":"))
    return (
      a === "::" ||
      a === "::1" ||
      a.startsWith("fe8") ||
      a.startsWith("fe9") ||
      a.startsWith("fea") ||
      a.startsWith("feb") ||
      a.startsWith("ff") ||
      a === "fd00:ec2::254" ||
      a.startsWith("2001:db8")
    );
  const p = a.split(".").map(Number);
  return (
    p[0] === 0 || p[0] === 127 || p[0] >= 224 || (p[0] === 169 && p[1] === 254)
  );
}
export async function assertSourceHost(host: string) {
  const normalized = normalizeHost(host);
  if (
    [
      "metadata.google.internal",
      "metadata",
      "instance-data.ec2.internal",
    ].includes(normalized)
  )
    throw new AppError(
      400,
      "Địa chỉ này không phải nguồn dữ liệu ứng dụng hợp lệ.",
    );
  let addresses: { address: string; family: number }[];
  try {
    addresses = isIP(normalized)
      ? [{ address: normalized, family: isIP(normalized) }]
      : await lookup(normalized, { all: true });
  } catch {
    throw new AppError(
      400,
      "Không phân giải được hostname nguồn. Kiểm tra địa chỉ đã nhập.",
    );
  }
  const local = localSourceDevelopment();
  if (
    !addresses.length ||
    addresses.some(
      (v) =>
        blockedSourceAddress(v.address) &&
        !(local && ["127.0.0.1", "::1"].includes(v.address)),
    )
  )
    throw new AppError(
      400,
      "Địa chỉ nguồn thuộc vùng hệ thống/loopback không được truy cập từ deployment này.",
    );
  return {
    hostname: normalized,
    addresses,
    allowHttp: addresses.every((v) => isPrivateAddress(v.address)),
  };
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
