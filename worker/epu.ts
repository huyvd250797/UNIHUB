import type { BrowserContext, Page } from "playwright";
import {
  AppError,
  SOURCE,
  SCREEN,
  type Option,
  type PageResult,
  type Detail,
  type Student,
} from "../lib/contracts";
import { parsePager, mapStudent, mapAddress } from "./dom";

const classesSelector = 'select[id="ArrIDLopHoc[]"]';
const courseSelector = 'select[id="ArrIDKhoaHoc[]"]';
const grid = "#gridHoSoSinhVien";
export class EpuConnector {
  private currentClass = "";
  private currentPage = 0;
  private seenStudents = new Map<string, Student>();
  constructor(
    readonly context: BrowserContext,
    readonly page: Page,
    private origin = SOURCE,
  ) {
    page.setDefaultTimeout(15000);
    page.on("dialog", async (dialog) => {
      await dialog.dismiss().catch(() => {});
    });
  }
  private async guard() {
    if (
      await this.page
        .locator("#UserName")
        .isVisible()
        .catch(() => false)
    )
      throw new AppError(
        "SESSION_EXPIRED",
        "Phiên eOffice đã hết hạn. Vui lòng đăng nhập lại.",
        401,
      );
    if (/\/login\.html/i.test(this.page.url()))
      throw new AppError(
        "SESSION_EXPIRED",
        "Phiên eOffice đã hết hạn. Vui lòng đăng nhập lại.",
        401,
      );
    const text = await this.page.locator("body").innerText();
    if (
      /access denied|không có quyền truy cập|không được phép truy cập/i.test(
        text,
      )
    )
      throw new AppError(
        "PERMISSION_DENIED",
        "Tài khoản chưa được quyền truy cập màn hình sinh viên.",
        403,
      );
    if (
      /verify you are human|checking your browser|xác minh.*robot|automated requests/i.test(
        text,
      )
    )
      throw new AppError(
        "SOURCE_CHALLENGE",
        "Nguồn yêu cầu xác minh tương tác. Connector đã dừng.",
        409,
      );
  }
  async login(username: string, password: string) {
    await this.page.goto(this.origin + "/login.html", {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    });
    const captcha = this.page.locator(
      'iframe[src*="recaptcha"], iframe[src*="hcaptcha"], input[autocomplete="one-time-code"]',
    );
    if (await captcha.count())
      throw new AppError(
        "INTERACTION_REQUIRED",
        "Nguồn yêu cầu CAPTCHA/OTP; bản thử chưa hỗ trợ bước này.",
        409,
      );
    await this.page.locator("#UserName").fill(username);
    await this.page.locator("#Password").fill(password);
    // Để mã JavaScript chính thức của eOffice xử lý mã hóa mật khẩu và CSRF.
    await this.page.locator('#form-login button[type="submit"]').click();
    const deadline = Date.now() + 30000;
    while (Date.now() < deadline) {
      if (!/\/login\.html/i.test(this.page.url())) break;
      if (
        await this.page
          .locator(
            "#msg-login-fail:visible, #div-errors .field-validation-error:visible",
          )
          .count()
      )
        throw new AppError(
          "LOGIN_REJECTED",
          "eOffice từ chối đăng nhập. Kiểm tra tài khoản và mật khẩu.",
          401,
        );
      // Navigation thành công có thể bắt đầu ngay giữa hai lần quan sát DOM.
      const dialogText = await this.page
        .locator(
          '.jconfirm:visible, [role="dialog"]:visible, .modal.show:visible',
        )
        .allTextContents()
        .catch(() => []);
      if (
        dialogText.some((t) =>
          /Tài khoản đang đăng nhập ở thiết bị khác/i.test(t),
        )
      )
        return "confirmation" as const;
      if (
        dialogText.some((t) =>
          /phiên|đăng nhập|session|OTP|xác nhận|thay thế/i.test(t),
        )
      )
        throw new AppError(
          "INTERACTION_REQUIRED",
          "eOffice yêu cầu xác nhận phiên hoặc xác thực bổ sung. App chưa tự chấp nhận thay thế phiên.",
          409,
        );
      await this.page.waitForTimeout(250);
    }
    await this.finishLogin();
    return "connected" as const;
  }
  private async finishLogin() {
    if (/\/login\.html/i.test(this.page.url()))
      throw new AppError(
        "LOGIN_NOT_CONFIRMED",
        "Chưa xác nhận được đăng nhập eOffice; không tạo phiên app.",
        401,
      );
    if (new URL(this.page.url()).origin !== this.origin)
      throw new AppError(
        "INTERACTION_REQUIRED",
        "Nguồn chuyển sang đăng nhập ngoài eOffice; bản thử đã dừng.",
        409,
      );
    await this.openStudents();
  }
  async confirmLogin(agree: boolean) {
    const dialog = this.page
      .locator(".jconfirm:visible")
      .filter({ hasText: "Tài khoản đang đăng nhập ở thiết bị khác" });
    if (!(await dialog.count()))
      throw new AppError(
        "CONFIRMATION_EXPIRED",
        "Yêu cầu xác nhận đã hết hạn. Vui lòng đăng nhập lại.",
        409,
      );
    if (!agree) {
      const cancelled = this.page.waitForResponse(
        (r) => new URL(r.url()).pathname === "/ASecurity/CancelPortalSession",
        { timeout: 15000 },
      );
      await Promise.all([
        cancelled,
        dialog
          .getByRole("button", { name: "Không đồng ý", exact: true })
          .click(),
      ]);
      return;
    }
    await Promise.all([
      this.page.waitForURL((url) => !url.pathname.endsWith("/login.html"), {
        timeout: 30000,
      }),
      dialog.getByRole("button", { name: "Đồng ý", exact: true }).click(),
    ]);
    await this.finishLogin();
  }
  async openStudents() {
    await this.page.goto(this.origin + SCREEN, {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    });
    await this.guard();
    await this.page.locator(classesSelector).waitFor({ state: "attached" });
    await this.page.locator("#btnTimGrid").waitFor({ state: "visible" });
    this.currentClass = "";
    this.currentPage = 0;
    this.seenStudents.clear();
  }
  async options(selector: string): Promise<Option[]> {
    return this.page
      .locator(selector + " option")
      .evaluateAll((options) =>
        options
          .map((o) => ({
            value: (o as HTMLOptionElement).value,
            label: (o.textContent || "").trim(),
          }))
          .filter((o) => o.value && o.value !== "0" && o.value !== "-1"),
      );
  }
  async filters() {
    await this.guard();
    return {
      courses: await this.options(courseSelector),
      classes: await this.options(classesSelector),
    };
  }
  async classes(courseId: string) {
    await this.guard();
    const options = await this.options(courseSelector);
    if (courseId && !options.some((o) => o.value === courseId))
      throw new AppError(
        "INVALID_FILTER",
        "Khóa học không nằm trong danh mục nguồn.",
      );
    await this.page
      .locator(courseSelector)
      .selectOption(courseId ? [courseId] : []);
    // Một số bản eOffice tải lại danh mục lớp khi chạy tìm kiếm. Đợi các request đang chạy kết thúc.
    await this.page
      .waitForLoadState("networkidle", { timeout: 10000 })
      .catch(() => {});
    this.currentClass = "";
    this.currentPage = 0;
    this.seenStudents.clear();
    return { classes: await this.options(classesSelector) };
  }
  private async gridAction(action: () => Promise<unknown>) {
    const responsePromise = this.page.waitForResponse(
      (r) =>
        new URL(r.url()).pathname === "/QLSV/HSSV_GridDanhSachHoSoSinhVien",
      { timeout: 30000 },
    );
    try {
      const [response] = await Promise.all([responsePromise, action()]);
      await response.finished();
      if (response.status() === 401 || response.status() === 403) {
        throw new AppError(
          response.status() === 401 ? "SESSION_EXPIRED" : "PERMISSION_DENIED",
          "Nguồn từ chối truy vấn. Kiểm tra phiên và quyền truy cập.",
          response.status(),
        );
      }
      if (response.status() >= 400)
        throw new AppError(
          "SOURCE_ERROR",
          "eOffice trả lỗi khi truy vấn dữ liệu.",
          502,
        );
      await this.page
        .locator(grid + " .k-loading-mask")
        .waitFor({ state: "hidden", timeout: 30000 });
      await this.guard();
      await this.page
        .locator(grid + " .k-pager-info")
        .waitFor({ state: "visible" });
    } catch (error) {
      await this.guard();
      if (error instanceof AppError) throw error;
      throw new AppError(
        "SOURCE_TIMEOUT",
        "Chưa nhận được kết quả truy vấn hoàn chỉnh. Không coi dữ liệu cũ là kết quả mới.",
        504,
      );
    }
  }
  private async readPage(classId: string): Promise<PageResult> {
    const pager = parsePager(
      await this.page.locator(grid + " .k-pager-info").innerText(),
    );
    const raw = await this.page.locator(grid).evaluate((root) => {
      const headers = [...root.querySelectorAll("thead th")].map((e) =>
        (e.textContent || "").trim().replace(/\s+/g, " "),
      );
      return [...root.querySelectorAll("tbody > tr")]
        .filter(
          (row) =>
            !row.classList.contains("k-detail-row") &&
            !!row.querySelector('input[id^="grid_ckb_select_"]'),
        )
        .map((row) => {
          const id = (
            row.querySelector('input[id^="grid_ckb_select_"]')?.id || ""
          ).replace("grid_ckb_select_", "");
          const cells = [...row.children].map((e) =>
            (e.textContent || "").trim(),
          );
          return {
            id,
            fields: Object.fromEntries(
              headers.map((h, i) => [h, cells[i] || ""]),
            ),
          };
        });
    });
    const items = raw.map(mapStudent);
    if (
      items.length !== Math.max(0, pager.end - pager.start + 1) &&
      pager.total !== 0
    )
      throw new AppError(
        "SOURCE_CHANGED",
        "Số dòng đọc được không khớp phân trang. Chưa trả kết quả.",
        502,
      );
    if (pager.total === 0 && items.length)
      throw new AppError(
        "SOURCE_CHANGED",
        "Kết quả rỗng không khớp dữ liệu bảng.",
        502,
      );
    const pageSize = Number(
      (
        await this.page
          .locator(grid + " .k-pager-sizes")
          .innerText()
          .catch(() => "")
      ).match(/\d+/)?.[0] || 10,
    );
    const page = pager.total ? Math.floor((pager.start - 1) / pageSize) + 1 : 1;
    this.currentPage = page;
    items.forEach((item) => this.seenStudents.set(item.id, item));
    return {
      items,
      page,
      pageSize,
      total: pager.total,
      totalPages: Math.max(1, Math.ceil(pager.total / pageSize)),
      classId,
      fetchedAt: new Date().toISOString(),
    };
  }
  async query(classId: string, pageNumber = 1): Promise<PageResult> {
    await this.guard();
    const available = await this.options(classesSelector);
    if (!available.some((o) => o.value === classId))
      throw new AppError(
        "INVALID_FILTER",
        "Lớp không có trong danh mục hiện tại. Hãy tải lại danh mục.",
      );
    // Không cho nhảy xa tùy ý: V0.1 dùng trang đầu/kế tiếp, tránh lặp request vô hạn.
    if (pageNumber === 1) {
      await this.page.locator(classesSelector).selectOption([classId]);
      this.currentClass = classId;
      this.currentPage = 0;
      this.seenStudents.clear();
      await this.gridAction(() => this.page.locator("#btnTimGrid").click());
    } else if (
      classId === this.currentClass &&
      pageNumber === this.currentPage + 1
    ) {
      await this.gridAction(() =>
        this.page.locator(grid + ' a[title="Trang tiếp theo"]').click(),
      );
    } else
      throw new AppError(
        "PAGE_SEQUENCE",
        "Hãy truy vấn từ trang đầu, sau đó chuyển từng trang kế tiếp.",
        409,
      );
    const result = await this.readPage(classId);
    if (result.page !== pageNumber)
      throw new AppError(
        "PAGE_STALLED",
        "Nguồn chưa chuyển sang trang yêu cầu. Dừng để tránh đọc trùng.",
        502,
      );
    return result;
  }
  async detail(id: string): Promise<Detail> {
    await this.guard();
    const student = this.seenStudents.get(id);
    if (!student)
      throw new AppError(
        "STUDENT_NOT_IN_RESULT",
        "Chỉ đọc chi tiết sinh viên có trong kết quả phiên hiện tại.",
        404,
      );
    const checkbox = this.page.locator("#grid_ckb_select_" + id);
    if (!(await checkbox.count()))
      throw new AppError(
        "STUDENT_NOT_ON_PAGE",
        "Sinh viên không còn ở trang hiện tại. Hãy truy vấn lại.",
        409,
      );
    const row = checkbox.locator("xpath=ancestor::tr[1]");
    const expand = row.locator(".k-hierarchy-cell a");
    // Kendo tạo khung trước khi tải giá trị. Chờ đúng MSSV xuất hiện, không đoán URL request chi tiết.
    const already = await row.evaluate(
      (el) =>
        el.nextElementSibling?.classList.contains("k-detail-row") &&
        el.nextElementSibling.getBoundingClientRect().height > 0,
    );
    if (!already) await expand.click();
    const detail = row.locator("xpath=following-sibling::tr[1]");
    await detail.waitFor({ state: "visible" });
    try {
      await this.page.waitForFunction(
        ({ id, code }) => {
          const row = document
            .querySelector("#grid_ckb_select_" + id)
            ?.closest("tr")?.nextElementSibling;
          return (
            row?.querySelector('span[id="MaSinhVien"]')?.textContent?.trim() ===
            code
          );
        },
        { id, code: student.code },
        { timeout: 30000 },
      );
    } catch {
      await this.guard();
      throw new AppError(
        "DETAIL_TIMEOUT",
        "Chi tiết chưa được điền đầy đủ từ nguồn. Chưa xác nhận địa chỉ.",
        504,
      );
    }
    const actualCode = await detail
      .locator('span[id="MaSinhVien"]')
      .innerText({ timeout: 15000 });
    if (actualCode.trim() !== student.code)
      throw new AppError(
        "DETAIL_MISMATCH",
        "Chi tiết không khớp mã sinh viên đang chọn.",
        502,
      );
    const fields = await detail.evaluate((el) =>
      Object.fromEntries(
        [...el.querySelectorAll("label")].map((label) => {
          const parent = label.parentElement;
          const key = (
            label.querySelector("b")?.textContent ||
            label.childNodes[0]?.textContent ||
            ""
          )
            .trim()
            .replace(/\s*:\s*$/, "");
          const value =
            parent?.querySelector("span[id]")?.textContent?.trim() || "";
          return [key, value];
        }),
      ),
    );
    if (
      ![
        "HKTT Tỉnh",
        "HKTT Huyện",
        "HKTT Phường xã",
        "Địa chỉ thường trú",
        "Địa chỉ liên lạc",
        "Địa chỉ tạm trú",
      ].every((key) => key in fields)
    )
      throw new AppError(
        "SOURCE_CHANGED",
        "Cấu trúc địa chỉ của nguồn đã thay đổi. Không đánh dấu dữ liệu là trống.",
        502,
      );
    return {
      ...student,
      address: mapAddress(fields),
      readAt: new Date().toISOString(),
    };
  }
}
