import { test, expect } from "@playwright/test";
test.use({ baseURL: "http://127.0.0.1:3120" });
test("source configuration requires no host approval UI or host-policy API", async ({
  page,
}) => {
  const hostCalls: string[] = [];
  page.on("request", (r) => {
    if (/\/hosts(?:\?|$)/.test(r.url())) hostCalls.push(r.url());
  });
  await page.goto("/login");
  await page
    .getByLabel("Email", { exact: true })
    .fill("manager@fixture.example");
  await page
    .getByLabel("Mật khẩu", { exact: true })
    .fill("Fixture-password-123!");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Một cổng kết nối. Nhiều đơn vị." }),
  ).toBeVisible();
  await page.goto("/epu/sources");
  await expect(
    page.getByRole("heading", { name: "Nguồn dữ liệu của đơn vị" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Host được phép", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Cho phép host", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Thêm nguồn", exact: true }).click();
  await expect(
    page.getByRole("dialog").getByLabel("Địa chỉ website *", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("dialog").getByText(/không cần khai báo hostname riêng/),
  ).toBeVisible();
  await page
    .getByRole("dialog")
    .getByLabel("Địa chỉ website *", { exact: true })
    .fill("https://eoffice.epu.edu.vn/");
  await expect(
    page
      .getByRole("dialog")
      .getByLabel("Đường dẫn màn hình *", { exact: true }),
  ).toBeVisible();
  expect(hostCalls).toEqual([]);
});
