import { test, expect } from "@playwright/test";
import ExcelJS from "exceljs";
test.use({ baseURL: "http://127.0.0.1:3120" });
const epu = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
async function login(page: any, email = "admin@fixture.example") {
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
test("Website source signs in with encrypted credentials, queries filters at source, paginates and exports exact results", async ({
  page,
  browser,
}) => {
  await login(page);
  await page.goto("/epu/sources");
  await page.getByRole("button", { name: "Thêm nguồn", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Thêm nguồn Website");
  await dialog
    .getByLabel("Tên nguồn *", { exact: true })
    .fill("Website fixture");
  await dialog
    .getByLabel("Địa chỉ website *", { exact: true })
    .fill("http://127.0.0.1:3133");
  await dialog.getByLabel("Username", { exact: true }).fill("fixture-user");
  await dialog.getByLabel("Password", { exact: true }).fill("fixture-password");
  await dialog
    .getByRole("switch", {
      name: "Dùng làm nguồn chính Sinh viên",
      exact: true,
    })
    .click();
  await page.screenshot({
    path: "/tmp/unihub-website-source-desktop.png",
    fullPage: true,
    animations: "disabled",
  });
  await dialog
    .getByRole("button", { name: "Lưu cấu hình", exact: true })
    .click();
  await expect(dialog).not.toBeVisible();
  const card = page.locator(".source-card").filter({
    has: page.getByRole("heading", { name: "Website fixture", exact: true }),
  });
  await card
    .getByRole("button", { name: "Kiểm tra kết nối", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("Đã mở màn hình");
  await page.goto("/epu/students/search");
  await expect(
    page.getByRole("heading", { name: "Tra cứu sinh viên tại nguồn" }),
  ).toBeVisible();
  await page.getByLabel("Khoa", { exact: true }).selectOption("it");
  await page.getByRole("button", { name: "Tìm kiếm", exact: true }).click();
  await expect(page.locator(".results-meta")).toContainText("27 hồ sơ");
  await expect(page.locator("tbody tr")).toHaveCount(25);
  await page.getByRole("button", { name: "Sau", exact: true }).click();
  await expect(page.locator("tbody tr")).toHaveCount(2);
  await expect(page.locator("tbody")).toContainText("00051");
  await page
    .getByLabel("Mã hoặc họ tên", { exact: true })
    .fill("không áp dụng đến khi tìm");
  await page
    .locator("tbody tr")
    .first()
    .getByRole("button", { name: "Xem", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toContainText("Địa chỉ mẫu");
  await page
    .getByRole("dialog")
    .locator(".modal-footer")
    .getByRole("button", { name: "Đóng", exact: true })
    .click();
  const download = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Xuất kết quả Excel", exact: true })
    .click();
  const file = await download;
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile((await file.path())!);
  expect(wb.worksheets[0].actualRowCount).toBe(28);
  expect(wb.worksheets[0].getCell("A2").text).toBe("00001");
  const snapshot = await (
    await page.request.get("http://127.0.0.1:3133/__snapshot")
  ).json();
  const saved = snapshot.unihub_sources.find(
    (s: any) => s.name === "Website fixture",
  );
  expect(saved.secret_cipher).not.toContain("fixture-password");
  const session = snapshot.unihub_website_sessions.find(
    (s: any) => s.source_id === saved.id,
  );
  expect(session.session_cipher).not.toContain("fixture-session");
  const publicSources = await (
    await page.request.get(`/api/institutions/${epu}/sources`)
  ).json();
  expect(JSON.stringify(publicSources)).not.toContain("fixture-password");
  expect(JSON.stringify(publicSources)).not.toContain("fixture-session");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "/tmp/unihub-website-search-mobile.png",
    fullPage: true,
    animations: "disabled",
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBeTruthy();
  const viewer = await browser.newContext({ baseURL: "http://127.0.0.1:3120" });
  try {
    const p = await viewer.newPage();
    await login(p, "viewer@fixture.example");
    const response = await p.request.post(
      `/api/institutions/${epu}/website/export`,
      { headers: { Origin: "http://127.0.0.1:3120" }, data: { filters: {} } },
    );
    expect(response.status()).toBe(403);
  } finally {
    await viewer.close();
  }
  await page.request.post("http://127.0.0.1:3133/__portal_mode", {
    data: { mode: "confirm" },
  });
  await page.goto("/epu/sources");
  const refreshedCard = page.locator(".source-card").filter({
    has: page.getByRole("heading", { name: "Website fixture", exact: true }),
  });
  await refreshedCard
    .getByRole("button", { name: "Kết nối lại", exact: true })
    .click();
  await expect(page.locator(".error-banner")).toContainText("không tự ngắt");
  const before = await (
    await page.request.get("http://127.0.0.1:3133/__portal_logins")
  ).json();
  const blocked = await page.request.post(
    `/api/institutions/${epu}/website/metadata`,
    { headers: { Origin: "http://127.0.0.1:3120" }, data: {} },
  );
  expect(blocked.status()).toBe(409);
  const after = await (
    await page.request.get("http://127.0.0.1:3133/__portal_logins")
  ).json();
  expect(after.count).toBe(before.count);
  await page.request.post("http://127.0.0.1:3133/__portal_mode", {
    data: { mode: "normal" },
  });
});

test("ambiguous source screen persists mapping-required status and recovers by selecting the target grid", async ({
  page,
}) => {
  await login(page);
  const source = {
    ...(await import("../lib/portal")).defaultSource(),
    kind: "website",
    name: "Ambiguous fixture",
    is_primary: true,
    secret: { username: "fixture-user", password: "fixture-password" },
  };
  source.config.baseUrl = "http://127.0.0.1:3133";
  source.config.mapping = {};
  const saved = await page.request.post(`/api/institutions/${epu}/sources`, {
    headers: { Origin: "http://127.0.0.1:3120" },
    data: source,
  });
  expect(saved.ok()).toBeTruthy();
  const id = (await saved.json()).id;
  try {
    await page.request.post("http://127.0.0.1:3133/__portal_mode", {
      data: { mode: "ambiguous" },
    });
    const checked = await page.request.post(
      `/api/institutions/${epu}/sources/${id}/test`,
      { headers: { Origin: "http://127.0.0.1:3120" }, data: {} },
    );
    expect(checked.ok()).toBeTruthy();
    const metadata = await checked.json();
    expect(metadata.ready).toBe(false);
    expect(metadata.message).toContain("nhiều bảng");
    expect(metadata.message).not.toContain("Too big");
    await page.goto("/epu/sources");
    let card = page.locator(".source-card").filter({
      has: page.getByRole("heading", {
        name: "Ambiguous fixture",
        exact: true,
      }),
    });
    await expect(card).toContainText("Chờ ánh xạ màn hình");
    await expect(card).not.toContainText("Chưa kiểm tra");
    await card.getByRole("button", { name: "Cấu hình", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await dialog
      .getByLabel("Mã bảng dữ liệu (tùy chọn)", { exact: true })
      .fill("grid");
    await dialog
      .getByRole("button", { name: "Lưu cấu hình", exact: true })
      .click();
    await expect(dialog).not.toBeVisible();
    await card
      .getByRole("button", { name: "Kiểm tra kết nối", exact: true })
      .click();
    await expect(page.getByRole("status")).toContainText("Đã mở màn hình");
    await expect(card).toContainText("Đã kiểm tra");
    await page.screenshot({
      path: "/tmp/unihub-113-sources.png",
      fullPage: true,
      animations: "disabled",
    });
    await page.goto("/epu/students/search");
    await expect(page.getByLabel("Khoa", { exact: true })).toBeVisible();
    await page.getByLabel("Khoa", { exact: true }).selectOption("it");
    await page.getByRole("button", { name: "Tìm kiếm", exact: true }).click();
    await expect(page.locator(".results-meta")).toContainText("27 hồ sơ");
    await page
      .getByRole("link", { name: "Nguồn dữ liệu", exact: true })
      .click();
    await expect(
      page.getByText("Nguồn Website · dữ liệu lấy theo từng truy vấn", {
        exact: true,
      }),
    ).toBeVisible();
    await page.screenshot({
      path: "/tmp/unihub-113-sources.png",
      fullPage: true,
      animations: "disabled",
    });
  } finally {
    await page.request.post("http://127.0.0.1:3133/__portal_mode", {
      data: { mode: "normal" },
    });
  }
});
