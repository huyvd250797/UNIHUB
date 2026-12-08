import { test, expect } from "@playwright/test";
import ExcelJS from "exceljs";
test("desktop: module, search, profile, select columns, export all filtered rows", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/demo-epu");
  await page.getByRole("link", { name: /Mở phân hệ/ }).click();
  await expect(
    page.getByRole("heading", { name: "Tổng quan sinh viên" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Tra cứu hồ sơ", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Tra cứu hồ sơ sinh viên" }),
  ).toBeVisible();
  await expect(page.locator(".results-meta")).toContainText("96 hồ sơ");
  await page.getByLabel("Tìm sinh viên").fill("nguyen minh an");
  await expect(page.locator("tbody tr")).toHaveCount(8);
  await page.locator("tbody tr").first().getByRole("link").first().click();
  await expect(
    page.getByRole("heading", { name: "Nguyễn Minh An", exact: true }),
  ).toBeVisible();
  await page.getByRole("tab", { name: "Địa chỉ & liên hệ" }).click();
  await expect(
    page.getByRole("heading", { name: "Thông tin liên hệ" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Quay lại danh sách" }).click();
  await page.getByLabel("Xóa tìm kiếm").click();
  await page.getByRole("button", { name: /Chọn cột/ }).click();
  const modal = page.getByRole("dialog");
  await modal.getByLabel("Email", { exact: true }).check();
  await modal.getByRole("button", { name: "Áp dụng", exact: true }).click();
  await expect(page.getByRole("button", { name: /Email/ })).toBeVisible();
  await page.getByRole("link", { name: "Xuất Excel", exact: true }).click();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Xuất Excel", exact: true }).click();
  const download = await downloadPromise;
  const path = await download.path();
  expect(path).toBeTruthy();
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(path!);
  expect(wb.worksheets[0].actualRowCount).toBe(97);
  expect(wb.worksheets[0].getCell("G1").text).toBe("Email");
  await page.getByRole("link", { name: "Xem lịch sử", exact: true }).click();
  await expect(page.getByRole("button", { name: "Tải xuống" })).toBeVisible();
  expect(errors).toEqual([]);
});
test("import mapping, validation, extended columns, source reset and selected export", async ({
  page,
}) => {
  await page.goto("/demo-epu/students/import");
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Sinh viên");
  ws.addRow([
    "MSSV",
    "Họ đệm",
    "Tên",
    "Lớp",
    "Tỉnh",
    "Xã phường",
    "Địa chỉ",
    "Ghi chú",
  ]);
  ws.addRow([
    "00123",
    "Nguyễn Minh",
    "An",
    "A1",
    "Đồng Nai",
    "Phường Long Bình",
    "Số 12",
    "Giữ nguyên",
  ]);
  ws.addRow([
    "00456",
    "Trần Ngọc",
    "Linh",
    "A2",
    "Hà Nội",
    "Phường Cầu Giấy",
    "Số 18",
    "Mở rộng",
  ]);
  const buffer = Buffer.from(await wb.xlsx.writeBuffer());
  await page.locator("input[type=file]").setInputFiles({
    name: "sinh-vien.xlsx",
    mimeType:
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer,
  });
  await expect(page.getByText("Dữ liệu hợp lệ", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /Nhập 2 sinh viên/ }).click();
  await page.getByRole("button", { name: "Xác nhận nhập" }).click();
  await expect(page.locator("tbody tr")).toHaveCount(2);
  await expect(page.getByText("00123", { exact: true })).toBeVisible();
  await page.getByLabel("Chọn 00123", { exact: true }).check();
  await page.getByRole("link", { name: "Xuất đã chọn" }).click();
  await expect(page.locator(".export-summary strong")).toHaveText(
    "1 sinh viên",
  );
  await page.getByLabel("Ghi chú", { exact: true }).check();
  const dl = page.waitForEvent("download");
  await page.getByRole("button", { name: "Xuất Excel", exact: true }).click();
  const d = await dl;
  const exported = new ExcelJS.Workbook();
  await exported.xlsx.readFile((await d.path())!);
  expect(exported.worksheets[0].getCell("A2").text).toBe("00123");
  expect(exported.worksheets[0].getCell("G2").text).toBe("Giữ nguyên");
  expect(exported.worksheets[0].actualRowCount).toBe(2);
  await page.getByRole("link", { name: "Nguồn dữ liệu", exact: true }).click();
  await page.getByRole("button", { name: "Khôi phục minh họa" }).click();
  await page.getByRole("button", { name: "Xác nhận", exact: true }).click();
  await expect(page.getByText("96 sinh viên", { exact: false })).toBeVisible();
});
test("invalid file is not imported", async ({ page }) => {
  await page.goto("/demo-epu/students/import");
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Test");
  ws.addRow(["MSSV", "Họ tên"]);
  ws.addRow(["001", "An"]);
  ws.addRow(["001", "Bình"]);
  await page.locator("input[type=file]").setInputFiles({
    name: "trung.xlsx",
    mimeType:
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: Buffer.from(await wb.xlsx.writeBuffer()),
  });
  await expect(page.getByText(/mã sinh viên 001 bị trùng/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Nhập 0 sinh viên/ }),
  ).toBeDisabled();
});
test("mobile layout, menu, theme and modal keyboard", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/demo-epu");
  await expect(
    page.getByRole("heading", { name: "Dữ liệu rõ ràng." }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await page.getByRole("link", { name: /Mở phân hệ/ }).click();
  await page.getByLabel("Mở menu", { exact: true }).click();
  await page.getByRole("link", { name: "Tra cứu hồ sơ", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Tra cứu hồ sơ sinh viên" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await page.getByRole("button", { name: /Chọn cột/ }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await page.getByRole("button", { name: "Phân hệ", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Tối", exact: true })
    .click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page
    .getByRole("dialog")
    .locator(".modal-footer")
    .getByRole("button", { name: "Đóng", exact: true })
    .click();
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page
    .getByRole("button", { name: "Giao diện Tối", exact: true })
    .click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("all main screens fit mobile and imported sample auto-maps Khoa and Khóa", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of [
    "/demo-epu/students",
    "/demo-epu/students/import",
    "/demo-epu/students/export",
    "/demo-epu/students/history",
    "/demo-epu/sources",
    "/demo-epu/students/reports",
    "/demo-epu/students/statistics",
  ]) {
    await page.goto(path);
    await expect(page.locator("h1")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      path,
    ).toBeTruthy();
  }
  await page.goto("/demo-epu/students/import");
  await page
    .locator("input[type=file]")
    .setInputFiles("examples/UNIHUB-Student-Import-Sample.xlsx");
  await expect(page.getByLabel("Ánh xạ Khoa", { exact: true })).toHaveValue(
    "4",
  );
  await expect(page.getByLabel("Ánh xạ Khóa", { exact: true })).toHaveValue(
    "5",
  );
  await page.getByRole("button", { name: /Nhập 2 sinh viên/ }).click();
  await page
    .getByRole("button", { name: "Xác nhận nhập", exact: true })
    .click();
  await expect(page.locator("tbody tr")).toHaveCount(2);
});
