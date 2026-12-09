import { test, expect } from "@playwright/test";
test("desktop: login qua proxy thật, cookie HttpOnly, lớp, địa chỉ, phân trang, proof, logout", async ({
  page,
  context,
}, testInfo) => {
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Đăng nhập & kết nối" }),
  ).toBeEnabled();
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({
    path: testInfo.outputPath("desktop-light.png"),
    fullPage: true,
  });
  await page.getByLabel("Tên đăng nhập", { exact: true }).fill("fixture-user");
  await page
    .getByLabel("Mật khẩu", { exact: true })
    .fill("fixture-only-password");
  const responsePromise = page.waitForResponse((r) =>
    r.url().endsWith("/api/connector/login"),
  );
  await page.getByRole("button", { name: "Đăng nhập & kết nối" }).click();
  const response = await responsePromise;
  expect(JSON.stringify(await response.json())).not.toContain(
    "fixture-session-secret",
  );
  await expect(
    page.getByRole("heading", { name: "Đã kết nối với eOffice" }),
  ).toBeVisible();
  const cookie = (await context.cookies()).find(
    (c) => c.name === "unihub_connection",
  );
  expect(cookie?.httpOnly).toBe(true);
  expect(cookie?.sameSite).toBe("Strict");
  expect(await page.evaluate(() => document.cookie)).not.toContain(
    "unihub_connection",
  );
  await page.getByLabel("Lớp cần tra cứu").selectOption("class1");
  await page.getByRole("button", { name: "Tra cứu", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "TEST001", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "TEST001", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByText("Tỉnh mẫu", { exact: true })).toBeVisible();
  await expect(
    page.getByText("Địa chỉ liên lạc mẫu", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Đóng", exact: true }).click();
  await page.getByRole("button", { name: "Trang kế tiếp" }).click();
  await expect(
    page.getByRole("button", { name: "TEST003", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Số sinh viên đối chiếu trên eOffice").fill("3");
  await page.getByRole("button", { name: "Bắt đầu kiểm chứng" }).click();
  await expect(page.getByRole("button", { name: "Biên bản JSON" })).toBeVisible(
    { timeout: 10000 },
  );
  await expect(
    page.getByText("Địa chỉ có dữ liệu: 3 · Trống: 0"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Đăng xuất & đóng phiên" }).click();
  await expect(
    page.getByRole("heading", { name: "Đăng nhập eOffice" }),
  ).toBeVisible();
  expect(
    (await context.cookies()).find((c) => c.name === "unihub_connection"),
  ).toBeUndefined();
});
test("xác nhận thay thế phiên là quyết định của người dùng, pending token không lộ", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Đăng nhập & kết nối" }),
  ).toBeEnabled();
  await page.getByLabel("Tên đăng nhập", { exact: true }).fill("confirm");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("fixture-password");
  const responsePromise = page.waitForResponse((r) =>
    r.url().endsWith("/api/connector/login"),
  );
  await page.getByRole("button", { name: "Đăng nhập & kết nối" }).click();
  expect(JSON.stringify(await (await responsePromise).json())).not.toContain(
    "fixture-pending-secret",
  );
  await expect(page.getByRole("alertdialog")).toBeVisible();
  await page.getByRole("button", { name: "Không đồng ý", exact: true }).click();
  await expect(page.getByRole("alertdialog")).not.toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Đăng nhập eOffice" }),
  ).toBeVisible();
  await page.getByLabel("Mật khẩu", { exact: true }).fill("fixture-password");
  await page.getByRole("button", { name: "Đăng nhập & kết nối" }).click();
  await page
    .getByRole("button", { name: "Đồng ý đăng nhập", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Đã kết nối với eOffice" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Đăng xuất & đóng phiên" }).click();
});
test("mobile: giao diện không tràn ngang, điều hướng và trạng thái chưa kết nối", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Dữ liệu nguồn. Góc nhìn riêng." }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Mở điều hướng" }).click();
  await page
    .getByRole("button", { name: "Kiểm chứng dữ liệu", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Kiểm chứng toàn bộ một lớp" }),
  ).toBeInViewport();
  await expect(
    page.getByRole("button", { name: "Bắt đầu kiểm chứng" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Tối", exact: true }).click();
  expect(await page.locator("html").getAttribute("data-theme")).toBe("dark");
  await page.screenshot({
    path: testInfo.outputPath("mobile-dark.png"),
    fullPage: true,
  });
});
test("reload khi proof chạy vẫn thấy tiến độ và thao tác dừng", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Đăng nhập & kết nối" }),
  ).toBeEnabled();
  await page.getByLabel("Tên đăng nhập", { exact: true }).fill("fixture-user");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("fixture-password");
  await page.getByRole("button", { name: "Đăng nhập & kết nối" }).click();
  await expect(
    page.getByRole("heading", { name: "Đã kết nối với eOffice" }),
  ).toBeVisible();
  await page.getByLabel("Lớp cần tra cứu").selectOption("class1");
  await page.getByRole("button", { name: "Bắt đầu kiểm chứng" }).click();
  await page.route("**/api/connector/proof/status", (route) =>
    route.fulfill({
      json: {
        proof: {
          id: "fixture",
          classId: "class1",
          classLabel: "LOP-THU",
          state: "running",
          fetched: 1,
          expected: 3,
          pages: 1,
          detailsRead: 1,
          detailTarget: 3,
          addressPresent: 1,
          addressMissing: 0,
          duplicateCount: 0,
          message: "Đang đọc",
        },
      },
    }),
  );
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Dừng kiểm chứng" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Tra cứu", exact: true }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Đăng xuất & đóng phiên" }).click();
});
test("proxy chặn origin khác và không cho tùy ý forward endpoint", async ({
  request,
}) => {
  const cross = await request.post("/api/connector/login", {
    headers: { origin: "https://other.example" },
    data: { username: "x", password: "x" },
  });
  expect(cross.status()).toBe(403);
  const unknown = await request.get("/api/connector/arbitrary");
  expect(unknown.status()).toBe(404);
});
