import { test, expect } from "@playwright/test";
import ExcelJS from "exceljs";
import { defaultSource } from "../lib/portal";
test.use({ baseURL: "http://127.0.0.1:3120" });
const epu = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  dntu = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
async function login(page: any, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page
    .getByLabel("Mật khẩu", { exact: true })
    .fill("Fixture-password-123!");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Một cổng kết nối. Nhiều đơn vị." }),
  ).toBeVisible();
}
test("authenticated configuration persists across login; encrypted sources, real REST adapter and tenant exports work", async ({
  page,
  context,
}) => {
  await login(page, "admin@fixture.example");
  await expect(page.getByRole("link", { name: "Mở workspace" })).toHaveCount(2);
  const cookies = await context.cookies();
  expect(
    cookies
      .filter((c) => c.name.includes("auth-token"))
      .every((c) => c.httpOnly),
  ).toBeTruthy();

  await page.goto("/epu/sources");
  await page.getByRole("button", { name: "Thêm nguồn", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Loại nguồn",{exact:true}).selectOption("api");
  await dialog
    .getByLabel("Tên nguồn *", { exact: true })
    .fill("EPU REST fixture");
  await dialog
    .getByLabel("Base URL *", { exact: true })
    .fill("http://127.0.0.1:3133");
  await dialog
    .getByLabel("Endpoint danh sách", { exact: true })
    .fill("/school/epu/students");
  await dialog
    .getByLabel("Xác thực API", { exact: true })
    .selectOption("bearer");
  await dialog
    .getByLabel("Token / API key", { exact: true })
    .fill("epu-fixture-token");
  await dialog
    .getByRole("button", { name: "Lưu cấu hình", exact: true })
    .click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await expect(
    page.getByRole("heading", { name: "EPU REST fixture" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Kiểm tra & xem trước", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toContainText("EPU00001");
  await page.getByRole("dialog").locator(".modal-footer button").click();
  const stored = await page.request.get(`/api/institutions/${epu}/sources`);
  const source = await stored.json();
  expect(source.sources[0].has_secret).toBe(true);
  expect(JSON.stringify(source)).not.toContain("epu-fixture-token");
  expect(JSON.stringify(source)).not.toContain("secret_cipher");
  const snapshot = await (
    await page.request.get("http://127.0.0.1:3133/__snapshot")
  ).json();
  expect(snapshot.unihub_sources[0].secret_cipher).not.toContain(
    "epu-fixture-token",
  );
  await page.goto("/epu/students/search");
  await expect(page.locator("tbody tr")).toHaveCount(15);
  await expect(page.locator(".results-meta")).toContainText("27 hồ sơ");
  await page.getByRole("link", { name: "Xuất Excel", exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Xuất Excel", exact: true }).click();
  const file = await download;
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile((await file.path())!);
  expect(wb.worksheets[0].actualRowCount).toBe(28);
  expect(wb.worksheets[0].getCell("A2").text).toBe("EPU00001");
  await page.goto("/dntu/students/search");
  await expect(page.locator(".error-banner[role=alert]")).toContainText(
    "chưa cấu hình nguồn chính",
  );
  await expect(page.locator("tbody tr")).toHaveCount(0);
  expect(await page.content()).not.toContain("EPU00001");
  const second = defaultSource();
  second.name = "DNTU REST fixture";
  second.is_primary = true;
  second.config.baseUrl = "http://127.0.0.1:3133";
  second.config.endpoint = "/school/dntu/students";
  second.config.authType = "bearer";
  second.secret = { token: "dntu-fixture-token" };
  const saved = await page.request.post(`/api/institutions/${dntu}/sources`, {
    headers: { Origin: "http://127.0.0.1:3120" },
    data: second,
  });
  expect(saved.ok()).toBeTruthy();
  await page.goto("/dntu/students/search");
  await expect(page.locator("tbody tr")).toHaveCount(13);
  await expect(page.getByText("DNTU00001", { exact: true })).toBeVisible();
  expect(await page.content()).not.toContain("EPU00001");
  await page.goto("/epu/students/history");
  await expect(
    page.getByRole("heading", { name: "Chưa có file xuất trong phiên" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Tài khoản", exact: true }).click();
  await page.getByRole("button", { name: "Đăng xuất", exact: true }).click();
  await login(page, "admin@fixture.example");
  await page.goto("/epu/sources");
  await expect(
    page.getByRole("heading", { name: "EPU REST fixture" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Cấu hình", exact: true }).click();
  await expect(page.getByLabel("Token / API key", { exact: true })).toHaveValue(
    "",
  );
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Hủy", exact: true })
    .click();
});
test("viewer cannot cross institution, read credentials, export or self-escalate through application APIs", async ({
  page,
}) => {
  await login(page, "viewer@fixture.example");
  await expect(page.getByRole("link", { name: "Mở workspace" })).toHaveCount(1);
  const wrong = await page.request.get(`/api/institutions/${dntu}/students`);
  expect(wrong.status()).toBe(403);
  const secret = await page.request.get(`/api/institutions/${epu}/sources`);
  expect(secret.status()).toBe(403);
  const output = await page.request.post(`/api/institutions/${epu}/exports`, {
    headers: { Origin: "http://127.0.0.1:3120" },
    data: { local: true, count: 1, columns: 1 },
  });
  expect(output.status()).toBe(403);
  const escalation = await page.request.post("/api/institutions", {
    headers: { Origin: "http://127.0.0.1:3120" },
    data: { name: "bad" },
  });
  expect(escalation.status()).toBe(403);
  await page.goto("/epu/students/export");
  await expect(
    page.getByRole("heading", { name: "Chưa được cấp quyền xuất dữ liệu" }),
  ).toBeVisible();
});
test("anonymous API access and cross-origin state changes are rejected", async ({
  request,
}) => {
  const response = await request.get(`/api/institutions/${epu}/students`);
  expect(response.status()).toBe(401);
  const bad = await request.post("/api/institutions", {
    headers: { Origin: "https://attacker.example" },
    data: {},
  });
  expect(bad.status()).toBe(403);
});
