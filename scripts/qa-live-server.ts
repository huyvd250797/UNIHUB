// Test-only Supabase HTTP contract fixture. Never imported by application routes.
// Uses fake accounts/keys, local in-memory data, and an isolated loopback server.
import {
  loginHtml,
  screenHtml,
  rows as websiteRows,
} from "../tests/fixtures/website";
import { epuPassword } from "../lib/server/website-client";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { randomUUID, createHmac } from "node:crypto";
const unitA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  unitB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const users = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    email: "admin@fixture.example",
    global: true,
  },
  {
    id: "22222222-2222-4222-8222-222222222222",
    email: "viewer@fixture.example",
    global: false,
  },
  {
    id: "33333333-3333-4333-8333-333333333333",
    email: "manager@fixture.example",
    global: false,
  },
];
const tables: Record<string, any[]> = {
  unihub_profiles: users.map((u) => ({
    id: u.id,
    email: u.email,
    display_name: u.email.split("@")[0],
    is_global_admin: u.global,
  })),
  unihub_institutions: [
    {
      id: unitA,
      slug: "epu",
      code: "EPU",
      name: "EPU fixture",
      color: "#2457e7",
      logo_url: "",
      active: true,
      student_module: true,
    },
    {
      id: unitB,
      slug: "dntu",
      code: "DNTU",
      name: "DNTU fixture",
      color: "#0d9d8c",
      logo_url: "",
      active: true,
      student_module: true,
    },
  ],
  unihub_memberships: [
    {
      institution_id: unitA,
      user_id: users[1].id,
      role: "viewer",
      can_export: false,
    },
    {
      institution_id: unitA,
      user_id: users[2].id,
      role: "unit_admin",
      can_export: true,
    },
  ],
  unihub_website_sessions: [],
  unihub_sources: [],
  unihub_audit_log: [],
};
let portalMode = "normal",
  portalLogins = 0;
const sessions = new Map<string, any>();
const serviceKey = "qa-service-only-key";
const publicKey = "qa-publishable-key";
const jwt = (user: any) => {
  const header = Buffer.from(
    JSON.stringify({ alg: "HS256", typ: "JWT" }),
  ).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({
      sub: user.id,
      aud: "authenticated",
      role: "authenticated",
      exp: Math.floor(Date.now() / 1000) + 3600,
      iat: Math.floor(Date.now() / 1000),
      email: user.email,
    }),
  ).toString("base64url");
  return `${header}.${payload}.${createHmac("sha256", "qa-signature").update(`${header}.${payload}`).digest("base64url")}`;
};
function authUser(u: any) {
  return {
    id: u.id,
    aud: "authenticated",
    role: "authenticated",
    email: u.email,
    email_confirmed_at: new Date().toISOString(),
    created_at: new Date().toISOString(),
    app_metadata: { provider: "email" },
    user_metadata: {},
    identities: [],
  };
}
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", "http://127.0.0.1:3133");
    const send = (data: unknown, status = 200) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(data));
    };
    const token = (req.headers.authorization || "").replace(/^Bearer /, "");
    const user = sessions.get(token);
    const service = token === serviceKey;
    const chunks: Buffer[] = [];
    for await (const part of req) chunks.push(part);
    const body = chunks.length
      ? req.headers["content-type"]?.includes(
          "application/x-www-form-urlencoded",
        )
        ? Object.fromEntries(
            new URLSearchParams(Buffer.concat(chunks).toString()),
          )
        : JSON.parse(Buffer.concat(chunks).toString())
      : {};
    if (url.pathname === "/__portal_mode") {
      portalMode = body.mode || "normal";
      send({ ok: true });
      return;
    }
    if (url.pathname === "/__portal_logins") {
      send({ count: portalLogins });
      return;
    }
    if (url.pathname === "/Common/GetPrivateKey") {
      send("fixture-private");
      return;
    }
    const html = (text: string) => {
      res.writeHead(200, { "Content-Type": "text/html" });
      res.end(text);
    };
    if (url.pathname === "/login.html" && req.method === "GET") {
      html(loginHtml);
      return;
    }
    if (url.pathname === "/login.html") {
      portalLogins++;
      if (portalMode === "confirm") {
        send({
          RequirePortalSessionConfirmation: true,
          PendingKey: "fixture-only",
        });
        return;
      }
      if (
        body.__RequestVerificationToken !== "fixture-csrf" ||
        body.Password !== epuPassword("fixture-password", "fixture-private")
      ) {
        send({ Errors: { Password: ["Invalid"] } });
        return;
      }
      res.setHeader("Set-Cookie", "portal=fixture-session; HttpOnly; Path=/");
      send({ Success: true });
      return;
    }
    if (
      url.pathname === "/QLSV/HSSV_DanhSachHoSoSinhVien" ||
      url.pathname === "/web/read"
    ) {
      if (
        !req.headers.cookie?.includes("portal=fixture-session") ||
        portalMode === "expired"
      ) {
        html(loginHtml);
        return;
      }
      if (url.pathname.includes("HSSV_")) {
        html(
          screenHtml +
            (portalMode === "ambiguous"
              ? '<div id="other"></div><script>$("#other").kendoGrid({dataSource:{transport:{read:{url:"/other",type:"POST"}}},columns:[{field:"OtherCode",title:"Mã sinh viên"},{field:"OtherName",title:"Họ tên"}]});</script>'
              : ""),
        );
        return;
      }
      if (portalMode === "html") {
        html("<h1>Error</h1>");
        return;
      }
      if (body.__RequestVerificationToken !== "fixture-csrf") {
        send({}, 403);
        return;
      }
      const filtered = websiteRows.filter(
        (s) =>
          (!body.faculty || s.faculty === body.faculty) &&
          (!body.query ||
            s.student_code.includes(body.query) ||
            s.full_name.includes(body.query)),
      );
      const page = Number(body.page),
        size = Number(body.pageSize);
      send({
        Data:
          portalMode === "repeat"
            ? filtered.slice(0, size)
            : filtered.slice((page - 1) * size, page * size),
        Total: filtered.length,
      });
      return;
    }
    if (url.pathname === "/health") {
      send({ ok: true });
      return;
    }
    if (url.pathname === "/__snapshot") {
      send(tables);
      return;
    }
    if (url.pathname === "/auth/v1/token") {
      const u = users.find((u) => u.email === body.email);
      if (!u || body.password !== "Fixture-password-123!") {
        send(
          {
            error: "invalid_grant",
            error_description: "Invalid login credentials",
          },
          400,
        );
        return;
      }
      const access = jwt(u);
      sessions.set(access, u);
      send({
        access_token: access,
        token_type: "bearer",
        expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        refresh_token: "qa-refresh",
        user: authUser(u),
      });
      return;
    }
    if (url.pathname === "/auth/v1/user") {
      if (!user) {
        send({ message: "Invalid JWT", code: "bad_jwt" }, 401);
        return;
      }
      send(authUser(user));
      return;
    }
    if (url.pathname === "/auth/v1/logout") {
      res.writeHead(204);
      res.end();
      return;
    }
    if (url.pathname === "/auth/v1/recover") {
      send({});
      return;
    }
    if (url.pathname === "/auth/v1/invite" && service) {
      send(authUser(users[1]));
      return;
    }
    if (url.pathname.startsWith("/school/")) {
      const code = url.pathname.split("/")[2];
      if (token !== `${code}-fixture-token`) {
        send({ error: "Source authentication failed" }, 401);
        return;
      }
      const page = Number(url.searchParams.get("page") || 1),
        limit = Number(url.searchParams.get("limit") || 500);
      const rows = Array.from({ length: code === "epu" ? 27 : 13 }, (_, i) => ({
        student_code: `${code.toUpperCase()}${String(i + 1).padStart(5, "0")}`,
        full_name: `${code.toUpperCase()} Sinh viên ${i + 1}`,
        class_name: `${code.toUpperCase()}-A1`,
        faculty: "Khoa mẫu",
        course: "2026",
        province: "Hà Nội",
        ward: "Phường mẫu",
        address: "Địa chỉ minh họa",
        status: "Đang học",
      }));
      send({
        data: rows.slice((page - 1) * limit, page * limit),
        total: rows.length,
      });
      return;
    }
    if (!service && !user) {
      send({ message: "Unauthorized" }, 401);
      return;
    }
    if (url.pathname.startsWith("/rest/v1/rpc/")) {
      if (!service) {
        send({ message: "permission denied" }, 403);
        return;
      }
      const fn = url.pathname.split("/").at(-1);
      if (fn === "unihub_website_lease") {
        const table = tables.unihub_website_sessions;
        let row = table.find((r) => r.source_id === body.p_source);
        if (row?.lease_until && Date.parse(row.lease_until) > Date.now()) {
          send(null);
          return;
        }
        const lease = randomUUID();
        if (!row) {
          row = {
            source_id: body.p_source,
            institution_id: body.p_unit,
            session_cipher: "",
            expires_at: new Date().toISOString(),
          };
          table.push(row);
        }
        row.lease_id = lease;
        row.lease_until = new Date(Date.now() + 120000).toISOString();
        send(lease);
        return;
      }
      if (fn === "unihub_user_by_email") {
        send(
          users.find(
            (u) => u.email.toLowerCase() === body.p_email.toLowerCase(),
          )?.id || null,
        );
        return;
      }
      if (fn === "unihub_save_source") {
        const existing = tables.unihub_sources.find((s) => s.id === body.p_id);
        if (existing && existing.institution_id !== body.p_unit) {
          send({ message: "mismatch" }, 400);
          return;
        }
        if (body.p_data.is_primary)
          tables.unihub_sources.forEach((s) => {
            if (s.institution_id === body.p_unit) s.is_primary = false;
          });
        const source = {
          ...existing,
          ...body.p_data,
          id: body.p_id,
          institution_id: body.p_unit,
          secret_cipher: body.p_cipher ?? existing?.secret_cipher ?? null,
          last_status: "unconfigured",
          last_error: null,
          last_checked_at: null,
          created_at: new Date().toISOString(),
        };
        if (existing) Object.assign(existing, source);
        else tables.unihub_sources.push(source);
        tables.unihub_audit_log.push({
          id: randomUUID(),
          institution_id: body.p_unit,
          actor_id: body.p_actor,
          action: "source.saved",
          details: { source_id: body.p_id },
          created_at: new Date().toISOString(),
        });
        send(body.p_id);
        return;
      }
      send({ message: "Unknown RPC" }, 404);
      return;
    }
    const table = url.pathname.split("/").at(-1)!;
    if (!tables[table]) {
      send({ message: "Unknown table" }, 404);
      return;
    }
    let rows = [...tables[table]];
    if (!service) {
      if (req.method !== "GET" || table === "unihub_sources") {
        send({ message: "permission denied" }, 403);
        return;
      }
      if (table === "unihub_profiles")
        rows = rows.filter((r) => r.id === user.id || user.global);
      if (table === "unihub_institutions" && !user.global)
        rows = rows.filter((r) =>
          tables.unihub_memberships.some(
            (m) => m.user_id === user.id && m.institution_id === r.id,
          ),
        );
      if (table === "unihub_memberships" && !user.global)
        rows = rows.filter((r) => r.user_id === user.id);
    }
    for (const [key, value] of url.searchParams) {
      if (value.startsWith("eq."))
        rows = rows.filter((r) => String(r[key]) === value.slice(3));
      if (value.startsWith("in.(")) {
        const values = value
          .slice(4, -1)
          .split(",")
          .map((s) => s.replace(/^"|"$/g, ""));
        rows = rows.filter((r) => values.includes(String(r[key])));
      }
    }
    if (req.method === "POST") {
      const values = Array.isArray(body) ? body : [body];
      rows = [];
      for (const data of values) {
        const keys =
          table === "unihub_memberships"
            ? ["institution_id", "user_id"]
            : table === "unihub_website_sessions"
              ? ["source_id"]
              : table === "unihub_host_rules"
                ? ["institution_id", "kind", "hostname"]
                : ["id"];
        const old = req.headers.prefer?.includes("merge-duplicates")
          ? tables[table].find((r) => keys.every((k) => r[k] === data[k]))
          : null;
        if (old) {
          Object.assign(old, data);
          rows.push(old);
        } else {
          const value = {
            id: randomUUID(),
            created_at: new Date().toISOString(),
            ...data,
          };
          tables[table].push(value);
          rows.push(value);
        }
      }
    }
    if (req.method === "PATCH") rows.forEach((r) => Object.assign(r, body));
    if (req.method === "DELETE")
      tables[table] = tables[table].filter((r) => !rows.includes(r));
    const order = url.searchParams.get("order");
    if (order) {
      const [key, direction] = order.split(".");
      rows.sort(
        (a, b) =>
          String(a[key]).localeCompare(String(b[key])) *
          (direction === "desc" ? -1 : 1),
      );
    }
    const limit = Number(url.searchParams.get("limit") || rows.length);
    rows = rows.slice(0, limit);
    const select = url.searchParams.get("select");
    if (select && select !== "*")
      rows = rows.map((r) =>
        Object.fromEntries(select.split(",").map((k) => [k, r[k]])),
      );
    if (req.headers.accept?.includes("vnd.pgrst.object")) {
      if (rows.length !== 1) {
        send(
          {
            code: "PGRST116",
            message: "JSON object requested, multiple (or no) rows returned",
            details: `The result contains ${rows.length} rows`,
          },
          406,
        );
        return;
      }
      send(rows[0]);
      return;
    }
    send(rows);
  } catch (e) {
    res.writeHead(500, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ message: "Fixture error" }));
  }
});
server.listen(3133, "127.0.0.1", () => {
  const app = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "--hostname",
      "127.0.0.1",
      "--port",
      "3120",
    ],
    {
      stdio: "inherit",
      env: {
        ...process.env,
        NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:3133",
        NEXT_PUBLIC_SUPABASE_ANON_KEY: publicKey,
        SUPABASE_SERVICE_ROLE_KEY: serviceKey,
        UNIHUB_ENCRYPTION_KEY: Buffer.alloc(32, 9).toString("base64"),
        UNIHUB_APP_URL: "http://127.0.0.1:3120",
        NEXT_PUBLIC_UNIHUB_ENABLE_DEMO: "false",
      },
    },
  );
  const close = () => {
    app.kill();
    server.close();
    process.exit();
  };
  process.on("SIGTERM", close);
  process.on("SIGINT", close);
  app.on("exit", (code) => {
    server.close();
    process.exit(code || 0);
  });
});
