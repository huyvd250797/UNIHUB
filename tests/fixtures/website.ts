// Fictional MVC portal reproducing the observed public eOffice login protocol.
import { createServer } from "node:http";
import { epuPassword } from "../../lib/server/website-client";
export const loginHtml = `<form action="/login.html" method="post"><input type="hidden" name="__RequestVerificationToken" value="fixture-csrf"><input name="UserName"><input name="Password" type="password"></form><script>/* PMTEncryptData /Common/GetPrivateKey */</script>`;
export const popupNoise =
  Array.from({ length: 45 }, (_, i) => `<input id="popup${i}">`).join("") +
  `<script>function popupOnly(){return {${Array.from({ length: 45 }, (_, i) => `p${i}:$("#popup${i}").val()`).join(",")}};}</script>`;
export const screenHtml =
  popupNoise +
  `<div id="grid"></div><label for="Faculty">Khoa</label><select id="Faculty"><option value="">Tất cả</option><option value="it">Công nghệ thông tin</option><option value="ee">Điện</option></select><label for="Query">Mã hoặc họ tên</label><input id="Query"><input type="hidden" name="__RequestVerificationToken" value="fixture-csrf"><script>function filters(){return {faculty:$("#Faculty").val(),query:$("#Query").val()};}$("#grid").kendoGrid({"dataSource":{"transport":{"read":{"url":"/web/read","type":"POST","data":filters}}},"columns":[{"field":"student_code","title":"Mã sinh viên"},{"field":"full_name","title":"Họ tên"},{"field":"class_name","title":"Lớp"},{"field":"province","title":"Tỉnh"},{"field":"ward","title":"Xã phường"},{"field":"address","title":"Địa chỉ chi tiết"}]});</script>`;
export const rows = Array.from({ length: 53 }, (_, i) => ({
  student_code: `00${String(i + 1).padStart(3, "0")}`,
  full_name: `Sinh viên thử ${i + 1}`,
  class_name: "TEST-01",
  province: "Tỉnh mẫu",
  ward: "Phường mẫu",
  address: "Địa chỉ mẫu",
  faculty: i % 2 ? "ee" : "it",
}));
export function websiteFixture() {
  let mode = "normal",
    logins = 0;
  const calls: Record<string, string>[] = [];
  const server = createServer(async (req, res) => {
    const url = new URL(req.url!, "http://127.0.0.1");
    const send = (payload: any, status = 200) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(payload));
    };
    const html = (text: string) => {
      res.writeHead(200, { "Content-Type": "text/html" });
      res.end(text);
    };
    if (url.pathname === "/Common/GetPrivateKey") {
      send("fixture-private");
      return;
    }
    if (url.pathname === "/login.html" && req.method === "GET") {
      html(loginHtml);
      return;
    }
    if (url.pathname === "/login.html") {
      logins++;
      const chunks = [];
      for await (const b of req) chunks.push(b);
      const data = Object.fromEntries(
        new URLSearchParams(Buffer.concat(chunks).toString()),
      );
      if (mode === "confirm") {
        send({
          RequirePortalSessionConfirmation: true,
          PendingKey: "fixture-only",
        });
        return;
      }
      if (
        data.__RequestVerificationToken !== "fixture-csrf" ||
        data.Password !== epuPassword("fixture-password", "fixture-private")
      ) {
        send({ Errors: { Password: ["Invalid"] } });
        return;
      }
      res.setHeader("Set-Cookie", "portal=fixture-session; HttpOnly; Path=/");
      send({ Success: true });
      return;
    }
    if (
      !req.headers.cookie?.includes("portal=fixture-session") ||
      mode === "expired"
    ) {
      html(loginHtml);
      return;
    }
    if (url.pathname === "/QLSV/HSSV_DanhSachHoSoSinhVien") {
      html(screenHtml);
      return;
    }
    if (url.pathname === "/web/detail") {
      send(
        rows.find((s) => s.student_code === url.searchParams.get("code")) || {},
      );
      return;
    }
    if (url.pathname === "/web/read") {
      const chunks = [];
      for await (const b of req) chunks.push(b);
      const data = Object.fromEntries(
        new URLSearchParams(Buffer.concat(chunks).toString()),
      );
      calls.push(data);
      if (mode === "html") {
        html("<h1>Error</h1>");
        return;
      }
      if (data.__RequestVerificationToken !== "fixture-csrf") {
        send({}, 403);
        return;
      }
      const filtered = rows.filter(
        (s) =>
          (!data.faculty || s.faculty === data.faculty) &&
          (!data.query ||
            s.student_code.includes(data.query) ||
            s.full_name.includes(data.query)),
      );
      const page = Number(data.page),
        size = Number(data.pageSize);
      send({
        Data:
          mode === "repeat"
            ? filtered.slice(0, size)
            : filtered.slice((page - 1) * size, page * size),
        Total: filtered.length,
      });
      return;
    }
    send({}, 404);
  });
  return {
    server,
    calls,
    get logins() {
      return logins;
    },
    setMode(value: string) {
      mode = value;
    },
  };
}
