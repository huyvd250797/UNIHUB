import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { chromium, type Browser } from "playwright";
import { EpuConnector } from "../worker/epu";
import { fixture } from "./fixtures/source";
let browser: Browser;
before(async () => {
  browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
  });
});
after(async () => {
  await browser?.close();
});
test("server browser: login, lớp, 2 trang, địa chỉ tải bất đồng bộ và dữ liệu Unicode", async () => {
  const source = await fixture(),
    context = await browser.newContext();
  try {
    const connector = new EpuConnector(
      context,
      await context.newPage(),
      source.origin,
    );
    assert.equal(
      await connector.login("fixture-user", "fixture-password"),
      "connected",
    );
    const options = await connector.filters();
    assert.equal(options.courses.length, 2);
    assert.equal(options.classes[0].label, "LOP-THU");
    await connector.classes("26");
    const first = await connector.query("class1");
    assert.equal(first.total, 3);
    assert.equal(first.items.length, 2);
    assert.equal(first.items[0].name, "SINH VIÊN MẪU 1");
    const detail = await connector.detail(first.items[0].id);
    assert.equal(detail.address.permanentProvince, "Tỉnh mẫu");
    assert.equal(detail.address.permanentWard, "Phường mẫu");
    assert.equal(detail.address.permanentDistrict, "");
    assert.equal(detail.address.permanentAddress, "Số 01, đường mẫu");
    assert.equal(detail.address.contactAddress, "Địa chỉ liên lạc mẫu");
    const second = await connector.query("class1", 2);
    assert.equal(second.page, 2);
    assert.equal(second.items[0].code, "TEST003");
    await assert.rejects(() => connector.detail("1"), /không còn ở trang/);
    await connector.classes("");
    assert.equal(
      await connector.page
        .locator('select[id="ArrIDKhoaHoc[]"] option:checked')
        .count(),
      0,
    );
  } finally {
    await context.close();
    await source.close();
  }
});
test("không tự đồng ý thay thế phiên đăng nhập", async () => {
  const source = await fixture("confirm"),
    context = await browser.newContext();
  try {
    const connector = new EpuConnector(
      context,
      await context.newPage(),
      source.origin,
    );
    assert.equal(await connector.login("test", "pass"), "confirmation");
    assert.match(connector.page.url(), /login/);
    await connector.confirmLogin(true);
    assert.match(connector.page.url(), /HSSV_DanhSach/);
  } finally {
    await context.close();
    await source.close();
  }
});
test("từ chối đăng nhập không tạo kết nối thành công", async () => {
  const source = await fixture("reject"),
    context = await browser.newContext();
  try {
    const connector = new EpuConnector(
      context,
      await context.newPage(),
      source.origin,
    );
    await assert.rejects(
      () => connector.login("test", "bad"),
      /từ chối đăng nhập/,
    );
  } finally {
    await context.close();
    await source.close();
  }
});
test("nguồn không chuyển trang phải báo lỗi, không đọc trùng", async () => {
  const source = await fixture(),
    context = await browser.newContext();
  try {
    const connector = new EpuConnector(
      context,
      await context.newPage(),
      source.origin,
    );
    await connector.login("a", "b");
    await connector.query("class1");
    source.state.stalled = true;
    await assert.rejects(() => connector.query("class1", 2), /chưa chuyển/);
  } finally {
    await context.close();
    await source.close();
  }
});
test("cấu trúc địa chỉ thay đổi phải báo lỗi thay vì gán địa chỉ rỗng", async () => {
  const source = await fixture(),
    context = await browser.newContext();
  try {
    const connector = new EpuConnector(
      context,
      await context.newPage(),
      source.origin,
    );
    await connector.login("a", "b");
    await connector.query("class1");
    source.state.detailBroken = true;
    await assert.rejects(() => connector.detail("1"), /Cấu trúc địa chỉ/);
  } finally {
    await context.close();
    await source.close();
  }
});
test("phiên nguồn hết hạn phải báo SESSION_EXPIRED", async () => {
  const source = await fixture(),
    context = await browser.newContext();
  try {
    const connector = new EpuConnector(
      context,
      await context.newPage(),
      source.origin,
    );
    await connector.login("a", "b");
    await connector.query("class1");
    source.state.expired = true;
    // Mô phỏng chính việc nguồn đưa trình duyệt về login khi phiên bị thu hồi.
    await connector.page.goto(source.origin + "/login.html");
    await assert.rejects(() => connector.filters(), /hết hạn/);
  } finally {
    await context.close();
    await source.close();
  }
});
