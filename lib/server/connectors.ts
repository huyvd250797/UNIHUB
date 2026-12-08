import { fields, emptyStudent, type Student } from "../student";
import { type SourceConfig, type SourceInput } from "../portal";
import {
  type HostRule,
  AppError,
  assertAllowedHost,
  safeIdentifier,
  sourceFailure,
} from "./security";
export type StoredSource = {
  id: string;
  institution_id: string;
  name: string;
  kind: SourceInput["kind"];
  enabled: boolean;
  is_primary: boolean;
  config: SourceConfig;
  secret_cipher: string | null;
  last_status?: string;
};
export type Credentials = {
  username?: string;
  password?: string;
  token?: string;
};
export const MAX_LIVE_ROWS = 20000;
export function readPath(value: unknown, path: string): unknown {
  if (!path) return value;
  let current = value;
  for (const part of path.split(".")) {
    if (
      !current ||
      typeof current !== "object" ||
      !Object.hasOwn(current, part)
    )
      return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}
const text = (value: unknown) =>
  value === null || value === undefined
    ? ""
    : value instanceof Date
      ? value.toISOString().slice(0, 10)
      : typeof value === "object"
        ? JSON.stringify(value)
        : String(value);
export function mappedStudent(row: unknown, c: SourceConfig): Student {
  const s = emptyStudent();
  for (const f of fields) {
    const path = c.mapping[f.key];
    if (path) s[f.key] = text(readPath(row, path)).trim();
  }
  if (!s.fullName)
    s.fullName = [s.lastName, s.firstName].filter(Boolean).join(" ");
  for (const column of c.extraColumns)
    s.extra[column] = text(readPath(row, column));
  if (!s.code || !s.fullName)
    throw new AppError(
      422,
      "Nguồn có hồ sơ thiếu mã sinh viên hoặc họ tên. Kiểm tra ánh xạ trường và view báo cáo.",
    );
  return s;
}
export function validateMapping(
  config: SourceConfig,
  kind: SourceInput["kind"],
) {
  if (
    !config.mapping.code ||
    (!config.mapping.fullName &&
      (!config.mapping.lastName || !config.mapping.firstName))
  )
    throw new AppError(
      400,
      "Cần ánh xạ Mã sinh viên và Họ tên, hoặc Họ đệm + Tên.",
    );
  const allowed = new Set<string>(fields.map((f) => f.key));
  for (const k of Object.keys(config.mapping))
    if (!allowed.has(k)) throw new AppError(400, "Trường chuẩn không hợp lệ.");
  if (kind !== "api" && kind !== "website")
    for (const v of [...Object.values(config.mapping), ...config.extraColumns])
      safeIdentifier(v);
}
export function databaseQuery(
  kind: Exclude<SourceInput["kind"], "api" | "website">,
  c: SourceConfig,
  offset: number,
  limit: number,
) {
  const quote = (value: string) => {
    const s = safeIdentifier(value);
    return kind === "mssql"
      ? `[${s}]`
      : kind === "mysql"
        ? `\`${s}\``
        : `"${s}"`;
  };
  const names = [...new Set([...Object.values(c.mapping), ...c.extraColumns])];
  const columns = names.map(quote).join(", ");
  const target =
    kind === "mysql" ? quote(c.view) : `${quote(c.schema)}.${quote(c.view)}`;
  const order = quote(c.mapping.code);
  return {
    sql:
      kind === "mssql"
        ? `SELECT ${columns} FROM ${target} ORDER BY ${order} OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY`
        : kind === "mysql"
          ? `SELECT ${columns} FROM ${target} ORDER BY ${order} LIMIT ? OFFSET ?`
          : `SELECT ${columns} FROM ${target} ORDER BY ${order} LIMIT $1 OFFSET $2`,
    params: kind === "mssql" ? { offset, limit } : [limit, offset],
    count: `SELECT COUNT(*) AS total FROM ${target}`,
  };
}
async function apiPage(
  c: SourceConfig,
  secret: Credentials,
  offset: number,
  limit: number,
  pageIndex = 0,
  rules: HostRule[] = [],
) {
  const base = new URL(c.baseUrl);
  const hostRule = await assertAllowedHost(base.hostname, "api", rules);
  if (
    base.protocol !== "https:" &&
    !(hostRule.allow_private && base.protocol === "http:")
  )
    throw new AppError(400, "API phải dùng HTTPS.");
  if (base.username || base.password || base.search || base.hash)
    throw new AppError(
      400,
      "Base URL không chứa mật khẩu, tham số hoặc fragment.",
    );
  if (
    !c.endpoint.startsWith("/") ||
    c.endpoint.startsWith("//") ||
    c.endpoint.includes("?") ||
    c.endpoint.includes("#")
  )
    throw new AppError(
      400,
      "Endpoint phải là đường dẫn bắt đầu bằng /, không chứa tham số hoặc URL khác.",
    );
  const url = new URL(
    base.origin + base.pathname.replace(/\/$/, "") + c.endpoint,
  );
  if (c.pagination !== "none") {
    url.searchParams.set(
      c.pageParam,
      String(c.pagination === "page" ? pageIndex + c.firstPage : offset),
    );
    url.searchParams.set(c.limitParam, String(limit));
  }
  const headers: Record<string, string> = { Accept: "application/json" };
  if (c.authType === "bearer") {
    if (!secret.token) throw new AppError(400, "Chưa cấu hình token API.");
    headers.Authorization = `Bearer ${secret.token}`;
  }
  if (c.authType === "api-key") {
    if (!secret.token) throw new AppError(400, "Chưa cấu hình API key.");
    headers[c.apiKeyHeader] = secret.token;
  }
  if (c.authType === "basic") {
    if (!secret.username || !secret.password)
      throw new AppError(400, "Chưa cấu hình tài khoản API.");
    headers.Authorization = `Basic ${Buffer.from(`${secret.username}:${secret.password}`).toString("base64")}`;
  }
  const response = await fetch(url, {
    headers,
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok)
    throw new AppError(
      502,
      `Nguồn API trả về HTTP ${response.status}. Kiểm tra xác thực và endpoint.`,
    );
  const reader = response.body?.getReader();
  if (!reader) throw new AppError(502, "Nguồn API không trả dữ liệu.");
  let size = 0;
  const chunks: Uint8Array[] = [];
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 8 * 1024 * 1024)
        throw new AppError(
          413,
          "Một trang dữ liệu vượt 8 MB. Giảm số dòng mỗi trang.",
        );
      chunks.push(value);
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  let payload: unknown;
  try {
    payload = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new AppError(502, "API không trả về JSON hợp lệ.");
  }
  const items = readPath(payload, c.itemsPath);
  if (!Array.isArray(items))
    throw new AppError(
      422,
      "Đường dẫn danh sách JSON không đúng. Kiểm tra Items path.",
    );
  const rawTotal = readPath(payload, c.totalPath);
  const total = rawTotal === undefined ? undefined : Number(rawTotal);
  if (total !== undefined && (!Number.isSafeInteger(total) || total < 0))
    throw new AppError(422, "Tổng số bản ghi API không hợp lệ.");
  return { rows: items, total };
}
async function databaseSession(
  source: StoredSource,
  secret: Credentials,
  rules: HostRule[],
) {
  const c = source.config;
  await assertAllowedHost(c.host, "db", rules);
  if (!c.database || !secret.username || !secret.password)
    throw new AppError(
      400,
      "Chưa đủ tên database, tài khoản hoặc mật khẩu nguồn.",
    );
  if (source.kind === "postgres") {
    const { Client } = await import("pg");
    const client = new Client({
      host: c.host,
      port: c.port,
      database: c.database,
      user: secret.username,
      password: secret.password,
      ssl: c.tls ? { rejectUnauthorized: true } : false,
      connectionTimeoutMillis: 8000,
      query_timeout: 10000,
      statement_timeout: 10000,
    });
    await client.connect();
    try {
      await client.query("BEGIN READ ONLY");
    } catch (e) {
      await client.end();
      throw e;
    }
    return {
      batch: async (offset: number, limit: number) => {
        const q = databaseQuery("postgres", c, offset, limit);
        return (await client.query(q.sql, q.params as number[])).rows;
      },
      close: async () => {
        await client.query("ROLLBACK").catch(() => {});
        await client.end();
      },
    };
  }
  if (source.kind === "mysql") {
    const mysql = await import("mysql2/promise");
    const conn = await mysql.createConnection({
      host: c.host,
      port: c.port,
      database: c.database,
      user: secret.username,
      password: secret.password,
      ssl: c.tls ? { rejectUnauthorized: true } : undefined,
      connectTimeout: 8000,
      supportBigNumbers: true,
      bigNumberStrings: true,
    });
    try {
      await conn.query("SET SESSION TRANSACTION READ ONLY");
      await conn.beginTransaction();
    } catch (e) {
      await conn.end();
      throw e;
    }
    return {
      batch: async (offset: number, limit: number) => {
        const q = databaseQuery("mysql", c, offset, limit);
        const [rows] = await conn.query(
          { sql: q.sql, timeout: 10000 },
          q.params as number[],
        );
        return rows as unknown[];
      },
      close: async () => {
        await conn.rollback().catch(() => {});
        await conn.end();
      },
    };
  }
  const { default: mssql } = await import("mssql");
  const pool = await new mssql.ConnectionPool({
    server: c.host,
    port: c.port,
    database: c.database,
    user: secret.username,
    password: secret.password,
    connectionTimeout: 8000,
    requestTimeout: 10000,
    pool: { max: 1, min: 0, idleTimeoutMillis: 1000 },
    options: {
      encrypt: c.tls,
      trustServerCertificate: false,
      enableArithAbort: true,
    },
  }).connect();
  return {
    batch: async (offset: number, limit: number) => {
      const q = databaseQuery("mssql", c, offset, limit);
      return (
        await pool
          .request()
          .input("offset", mssql.Int, offset)
          .input("limit", mssql.Int, limit)
          .query(q.sql)
      ).recordset as unknown[];
    },
    close: async () => {
      await pool.close();
    },
  };
}
export async function readSource(
  source: StoredSource,
  secret: Credentials,
  preview = false,
  rules: HostRule[] = [],
): Promise<Student[]> {
  if (source.kind === "website")
    throw new AppError(
      409,
      "Nguồn Website dùng tra cứu tại nguồn. Mở Tra cứu hồ sơ; không tải toàn bộ vào dashboard.",
    );
  validateMapping(source.config, source.kind);
  let db: Awaited<ReturnType<typeof databaseSession>> | undefined;
  try {
    if (source.kind !== "api")
      db = await databaseSession(source, secret, rules);
    const rows: Student[] = [];
    const ids = new Set<string>();
    let offset = 0;
    let pageIndex = 0;
    let expectedTotal: number | undefined;
    const pageSize = preview ? 5 : source.config.pageSize;
    const started = Date.now();
    while (true) {
      if (Date.now() - started > 40000)
        throw new AppError(
          504,
          "Nguồn phản hồi chậm. Hãy giảm phạm vi view hoặc kiểm tra kết nối.",
        );
      const batch =
        source.kind === "api"
          ? await apiPage(
              source.config,
              secret,
              offset,
              pageSize,
              pageIndex,
              rules,
            )
          : { rows: await db!.batch(offset, pageSize), total: undefined };
      if (batch.total !== undefined && !preview) {
        if (expectedTotal === undefined) expectedTotal = batch.total;
        else if (expectedTotal !== batch.total)
          throw new AppError(
            422,
            "Tổng bản ghi nguồn thay đổi trong lúc lấy dữ liệu. Hãy thử lại.",
          );
      }
      if (batch.total !== undefined && batch.total > MAX_LIVE_ROWS && !preview)
        throw new AppError(
          413,
          "Nguồn vượt 20.000 sinh viên cho một lần lấy dữ liệu. Cần giới hạn view hoặc endpoint; ứng dụng không trả dữ liệu thiếu.",
        );
      if (!batch.rows.length) {
        if (batch.total !== undefined && offset < batch.total && !preview)
          throw new AppError(
            422,
            "API trả trang rỗng trước tổng số bản ghi. Kiểm tra cấu hình phân trang.",
          );
        break;
      }
      for (const raw of batch.rows) {
        const s = mappedStudent(raw, source.config);
        if (ids.has(s.code.toLowerCase()))
          throw new AppError(
            422,
            "Nguồn có mã trùng hoặc API lặp trang. Kiểm tra view và cấu hình phân trang.",
          );
        ids.add(s.code.toLowerCase());
        rows.push(s);
        if (rows.length > MAX_LIVE_ROWS)
          throw new AppError(
            413,
            "Nguồn vượt 20.000 sinh viên. Cần giới hạn view/endpoint trước khi tải.",
          );
        if (preview && rows.length >= 5) return rows;
      }
      offset += batch.rows.length;
      pageIndex++;
      if (source.kind === "api" && source.config.pagination === "none") {
        if (batch.total !== undefined && batch.total > rows.length)
          throw new AppError(
            422,
            "API chưa trả đủ dữ liệu. Hãy bật và cấu hình phân trang.",
          );
        break;
      }
      if (batch.total !== undefined && offset >= batch.total) break;
      if (
        source.kind !== "api" &&
        batch.total === undefined &&
        batch.rows.length < pageSize
      )
        break;
      if (source.kind === "api" && batch.rows.length > pageSize)
        throw new AppError(
          422,
          "API không tuân thủ kích thước trang đã cấu hình.",
        );
    }
    if (
      !preview &&
      expectedTotal !== undefined &&
      rows.length !== expectedTotal
    )
      throw new AppError(
        422,
        "Số hồ sơ nhận được không khớp tổng của API. Kiểm tra phân trang.",
      );
    return rows;
  } catch (e) {
    throw sourceFailure(e);
  } finally {
    if (db) await db.close().catch(() => {});
  }
}
