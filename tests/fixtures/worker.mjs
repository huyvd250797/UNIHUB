import { createServer } from "node:http";
// Worker giả chỉ dùng cho test UI/proxy, không được import vào code production.
const sessions = new Set();
let polls = 0;
const student = (id) => ({
  id: String(id),
  code: "TEST00" + id,
  lastName: "SINH VIÊN",
  firstName: "MẪU " + id,
  name: "SINH VIÊN MẪU " + id,
  className: "LOP-THU",
  faculty: "Khoa mẫu",
  major: "Ngành mẫu",
  gender: "Nữ",
  birthDate: "01/01/2000",
});
const key = "fixture-only-key-not-for-production-12345";
const proof = {
  id: "fixture-proof",
  state: "complete",
  classId: "class1",
  classLabel: "LOP-THU",
  startedAt: new Date().toISOString(),
  endedAt: new Date().toISOString(),
  expected: 3,
  manualExpected: 3,
  fetched: 3,
  pages: 2,
  detailsRead: 3,
  detailTarget: 3,
  addressPresent: 3,
  addressMissing: 0,
  duplicateCount: 0,
  countMatches: true,
  manualCountMatches: true,
  message: "Đã đọc đủ theo tổng số nguồn trả về.",
};
createServer(async (req, res) => {
  const send = (data, status = 200) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(data));
  };
  if (req.url === "/") return send({ ok: true });
  if (req.headers.authorization !== `Bearer ${key}`)
    return send({ error: { code: "KEY", message: "Wrong key" } }, 401);
  let text = "";
  for await (const chunk of req) text += chunk;
  const input = JSON.parse(text || "{}");
  const info = {
    connected: true,
    username: "fixture-user",
    expiresAt: new Date(Date.now() + 1800000).toISOString(),
    mode: "live",
  };
  if (req.url === "/login") {
    if (input.username === "confirm")
      return send(
        { pendingConfirmation: true, pendingId: "fixture-pending-secret" },
        202,
      );
    sessions.add("fixture-session-secret");
    return send({ ...info, sessionId: "fixture-session-secret" });
  }
  if (req.url === "/login/confirm") {
    if (req.headers["x-pending-id"] !== "fixture-pending-secret")
      return send({ error: { message: "Missing pending cookie" } }, 409);
    if (!input.agree) return send({ cancelled: true });
    sessions.add("fixture-session-secret");
    return send({ ...info, sessionId: "fixture-session-secret" });
  }
  if (!sessions.has(req.headers["x-session-id"]))
    return send(
      { error: { code: "SESSION_EXPIRED", message: "Vui lòng đăng nhập." } },
      401,
    );
  if (req.url === "/session") return send(info);
  if (req.url === "/logout") {
    sessions.delete(req.headers["x-session-id"]);
    return send({ ok: true });
  }
  if (req.url === "/filters")
    return send({
      courses: [{ value: "26", label: "2026" }],
      classes: [{ value: "class1", label: "LOP-THU" }],
    });
  if (req.url === "/classes")
    return send({ classes: [{ value: "class1", label: "LOP-THU" }] });
  if (req.url === "/students")
    return send({
      items: input.page === 2 ? [student(3)] : [student(1), student(2)],
      page: input.page || 1,
      pageSize: 2,
      total: 3,
      totalPages: 2,
      classId: "class1",
      fetchedAt: new Date().toISOString(),
    });
  if (req.url === "/student")
    return send({
      ...student(input.id),
      address: {
        permanentProvince: "Tỉnh mẫu",
        permanentDistrict: "",
        permanentWard: "Phường mẫu",
        permanentAddress: "01 Đường mẫu",
        contactAddress: "Địa chỉ liên lạc mẫu",
        temporaryAddress: "",
      },
      readAt: new Date().toISOString(),
    });
  if (req.url === "/proof/start") {
    polls = 0;
    return send(
      {
        proof: {
          ...proof,
          state: "running",
          fetched: 0,
          detailsRead: 0,
          pages: 0,
          expected: null,
        },
      },
      202,
    );
  }
  if (req.url === "/proof/status")
    return send({ proof: ++polls ? proof : null });
  if (req.url === "/proof/cancel") return send({ ok: true });
  return send({ error: { message: "Not found" } }, 404);
}).listen(4199, "127.0.0.1");
