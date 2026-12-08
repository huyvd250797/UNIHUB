import { createCipheriv, pbkdf2Sync } from "node:crypto";
import { CookieJar } from "tough-cookie";
import { load } from "cheerio";
import { AppError, assertAllowedHost, type HostRule } from "./security";
import {
  type WebsiteConfig,
  type WebsiteFilter,
  type FilterDefinition,
} from "../website";
import {
  readPath,
  mappedStudent,
  type StoredSource,
  type Credentials,
} from "./connectors";
import { type SourceConfig } from "../portal";
export class WebsiteAuthError extends AppError {
  constructor(
    message = "Phiên eOffice hết hạn hoặc cần xác thực lại. Quản trị chọn Kết nối lại.",
  ) {
    super(409, message);
  }
}
export function epuPassword(password: string, privateKey: string) {
  const key = pbkdf2Sync(privateKey, "CryptographyPMT-EMS", 1000, 16, "sha1");
  const cipher = createCipheriv(
    "aes-128-cbc",
    key,
    Buffer.from("e84ad660c4721ae0e84ad660c4721ae0", "hex"),
  );
  return Buffer.concat([
    cipher.update(password, "utf8"),
    cipher.final(),
  ]).toString("base64");
}
export function isLogin(html: string) {
  const $ = load(html);
  return $("form")
    .toArray()
    .some((el) => {
      const form = $(el);
      return (
        form.find("input[type=password]").length > 0 &&
        (form.attr("id") === "form-login" ||
          form.find("input[name=UserName]").length > 0 ||
          /\/login\.html(?:[?#]|$)/i.test(form.attr("action") || ""))
      );
    });
}
export class WebsiteClient {
  jar: CookieJar;
  readonly origin: string;
  readonly loginPath: string;
  constructor(
    readonly source: StoredSource,
    readonly rules: HostRule[],
    stored?: string,
  ) {
    const url = new URL(source.config.baseUrl);
    this.origin = url.origin;
    this.loginPath = source.config.website.loginPath;
    if (
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      url.pathname !== "/"
    )
      throw new AppError(
        400,
        "Nguồn Website chỉ nhập địa chỉ gốc, không có đường dẫn hay thông tin xác thực.",
      );
    this.jar = stored ? CookieJar.deserializeSync(stored) : new CookieJar();
  }
  async request(
    path: string,
    method = "GET",
    data?: Record<string, string>,
    encoding: "form" | "json" = "form",
    ajax = false,
    follow = 0,
  ): Promise<{ text: string; type: string; path: string }> {
    const url = new URL(path, this.origin);
    if (url.origin !== this.origin || url.username || url.password || url.hash)
      throw new AppError(
        400,
        "Website không được chuyển thông tin đăng nhập sang domain khác.",
      );
    const rule = await assertAllowedHost(url.hostname, "api", this.rules);
    if (
      url.protocol !== "https:" &&
      !(url.protocol === "http:" && rule.allow_private)
    )
      throw new AppError(400, "Website phải dùng HTTPS.");
    const headers: Record<string, string> = {
      Accept: ajax
        ? "application/json,text/html"
        : "text/html,application/json",
      Cookie: this.jar.getCookieStringSync(url.href),
    };
    let body: string | undefined;
    if (method === "GET" && data)
      Object.entries(data).forEach(([k, v]) => url.searchParams.set(k, v));
    if (method === "POST") {
      headers.Origin = this.origin;
      headers.Referer =
        this.origin +
        (url.pathname === this.loginPath
          ? this.loginPath
          : this.source.config.website.screenPath);
      headers["Content-Type"] =
        encoding === "json"
          ? "application/json"
          : "application/x-www-form-urlencoded; charset=UTF-8";
      body =
        encoding === "json"
          ? JSON.stringify(data || {})
          : new URLSearchParams(data).toString();
    }
    if (ajax) headers["X-Requested-With"] = "XMLHttpRequest";
    let response: Response;
    try {
      response = await fetch(url, {
        method,
        headers,
        body,
        redirect: "manual",
        cache: "no-store",
        signal: AbortSignal.timeout(10000),
      });
    } catch {
      throw new AppError(
        502,
        "Không kết nối được website nguồn. Kiểm tra mạng, hostname và TLS.",
      );
    }
    for (const cookie of response.headers.getSetCookie())
      this.jar.setCookieSync(cookie, url.href, { ignoreError: true });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      if (follow >= 4)
        throw new AppError(502, "Website chuyển hướng quá nhiều lần.");
      const next = new URL(response.headers.get("location") || "", url);
      if (next.origin !== this.origin)
        throw new WebsiteAuthError(
          "Website yêu cầu chuyển sang domain đăng nhập khác/SSO. Connector hiện tại chưa hỗ trợ luồng này.",
        );
      const keep = [307, 308].includes(response.status);
      return this.request(
        next.pathname + next.search,
        keep ? method : "GET",
        keep ? data : undefined,
        encoding,
        ajax,
        follow + 1,
      );
    }
    if ([401, 403].includes(response.status))
      throw new WebsiteAuthError(
        "Website từ chối phiên hoặc quyền truy cập. Kiểm tra tài khoản và quyền tại nguồn.",
      );
    if (!response.ok)
      throw new AppError(502, `Website nguồn trả HTTP ${response.status}.`);
    const reader = response.body?.getReader();
    if (!reader) throw new AppError(502, "Website không trả nội dung.");
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > 8 * 1024 * 1024)
          throw new AppError(413, "Nội dung website vượt 8 MB.");
        chunks.push(value);
      }
    } finally {
      await reader.cancel().catch(() => {});
    }
    return {
      text: Buffer.concat(chunks).toString("utf8"),
      type: response.headers.get("content-type") || "",
      path: url.pathname,
    };
  }
  async login(secret: Credentials) {
    if (!secret.username || !secret.password)
      throw new WebsiteAuthError("Chưa có username/password nguồn Website.");
    this.jar = new CookieJar();
    const page = await this.request(this.loginPath);
    const $ = load(page.text);
    const form = $("form")
      .filter((_, el) => $(el).find("input[type=password]").length > 0)
      .first();
    if (!form.length)
      throw new WebsiteAuthError(
        "Không nhận diện được form đăng nhập tương thích. Có thể cần SSO hoặc connector khác.",
      );
    if (
      $(
        '.g-recaptcha,[name="g-recaptcha-response"],input[name*="OTP"],input[name*="Captcha"]',
      ).length
    )
      throw new WebsiteAuthError(
        "Website yêu cầu CAPTCHA/OTP. Cần xác thực qua luồng hỗ trợ riêng.",
      );
    const action = new URL(form.attr("action") || this.loginPath, this.origin);
    if (action.origin !== this.origin)
      throw new WebsiteAuthError(
        "Form đăng nhập chuyển domain; connector chưa hỗ trợ SSO.",
      );
    const values = hiddenInputs(page.text);
    values.UserName = secret.username;
    values.Password = secret.password;
    if (
      page.text.includes("PMTEncryptData") &&
      page.text.includes("/Common/GetPrivateKey")
    ) {
      const key = await this.request(
        "/Common/GetPrivateKey",
        "GET",
        { salt: secret.username },
        "form",
        true,
      );
      let value = key.text;
      try {
        const parsed = JSON.parse(value);
        if (typeof parsed === "string") value = parsed;
      } catch {}
      if (!value || value.length > 4000)
        throw new WebsiteAuthError(
          "Không lấy được thông tin mã hóa đăng nhập eOffice.",
        );
      values.Password = epuPassword(secret.password, value);
    }
    const result = await this.request(
      action.pathname + action.search,
      "POST",
      values,
      "form",
      true,
    );
    let payload: any;
    try {
      payload = JSON.parse(result.text);
    } catch {}
    if (payload?.RequirePortalSessionConfirmation)
      throw new WebsiteAuthError(
        "Tài khoản đang có phiên trên thiết bị khác và eOffice yêu cầu xác nhận. UNIHUB không tự ngắt phiên đó; hãy dùng tài khoản tích hợp riêng hoặc xử lý phiên tại eOffice.",
      );
    if (
      payload?.Success === false ||
      payload?.success === false ||
      (payload?.Errors &&
        JSON.stringify(payload.Errors) !== "{}" &&
        JSON.stringify(payload.Errors) !== "[]") ||
      payload?.error ||
      isLogin(result.text)
    )
      throw new WebsiteAuthError(
        "Đăng nhập eOffice chưa thành công. Kiểm tra tài khoản, mật khẩu hoặc yêu cầu xác thực.",
      );
    return this.screen();
  }
  async screen() {
    const screen = await this.request(this.source.config.website.screenPath);
    if (
      isLogin(screen.text) ||
      screen.path.toLowerCase() === this.loginPath.toLowerCase()
    )
      throw new WebsiteAuthError();
    return screen.text;
  }
  serialize() {
    return JSON.stringify(this.jar.serializeSync());
  }
}
export function hiddenInputs(html: string) {
  const $ = load(html);
  const values: Record<string, string> = {};
  $("input[type=hidden][name]").each((_, el) => {
    const name = $(el).attr("name")!;
    if (
      !/password|token(?!$)/i.test(name) ||
      name === "__RequestVerificationToken"
    )
      values[name] = $(el).attr("value") || "";
  });
  return values;
}
// Only declarative Kendo transport.read is inspected; no source JavaScript is executed.
export function discoverProfile(html: string, configured: WebsiteConfig) {
  const $ = load(html);
  let profile = { ...configured, filters: [...configured.filters] };
  if (!profile.dataPath) {
    const reads = [
      ...html.matchAll(
        /["']?read["']?\s*:\s*\{[^{}]{0,1500}?["']?url["']?\s*:\s*["']([^"']+)["']([^{}]{0,500})\}/g,
      ),
    ];
    const unique = [...new Set(reads.map((m) => m[1]))];
    if (unique.length === 1) {
      profile.dataPath = unique[0];
      const method = reads[0][0].match(
        /["']?(?:type|method)["']?\s*:\s*["'](GET|POST)["']/i,
      );
      if (method) profile.method = method[1].toUpperCase() as "GET" | "POST";
    }
  }
  if (!profile.filters.length) {
    // MVC parameter function: { parameter: $("#control").val() }. Other expressions require explicit mapping.
    const mappings = [
      ...html.matchAll(
        /["']?([A-Za-z_][A-Za-z0-9_]*)["']?\s*:\s*\$\(["']#([A-Za-z_][A-Za-z0-9_]*)["']\)\.val\(\)/g,
      ),
    ];
    const used = new Set<string>();
    for (const m of mappings) {
      const control = $("[id]")
        .filter((_, el) => $(el).attr("id") === m[2])
        .first();
      if (
        !control.length ||
        control.attr("type") === "password" ||
        control.attr("type") === "hidden" ||
        used.has(m[1])
      )
        continue;
      used.add(m[1]);
      const label =
        $("label")
          .filter((_, el) => $(el).attr("for") === m[2])
          .first()
          .text()
          .trim() ||
        control.attr("placeholder") ||
        m[1];
      profile.filters.push({
        id: m[1],
        param: m[1],
        control: m[2],
        label,
        optionsPath: "",
        optionsItems: "",
        valueField: "Value",
        textField: "Text",
      });
    }
  }
  return profile;
}
export async function filterDefinitions(
  client: WebsiteClient,
  html: string,
  p: WebsiteConfig,
) {
  const $ = load(html);
  const definitions: FilterDefinition[] = [];
  for (const f of p.filters) {
    let options: { value: string; label: string }[] | undefined;
    const select = $("select")
      .filter(
        (_, el) =>
          $(el).attr("id") === f.control || $(el).attr("name") === f.control,
      )
      .first();
    if (select.length)
      options = select
        .find("option")
        .toArray()
        .map((el) => ({
          value: $(el).attr("value") || "",
          label: $(el).text().trim(),
        }))
        .filter((v) => v.value);
    if (f.optionsPath) {
      const data = await client.request(
        f.optionsPath,
        "GET",
        undefined,
        "form",
        true,
      );
      if (isLogin(data.text)) throw new WebsiteAuthError();
      let payload: unknown;
      try {
        payload = JSON.parse(data.text);
      } catch {
        throw new AppError(422, "Danh mục nguồn không trả JSON hợp lệ.");
      }
      const rows = readPath(payload, f.optionsItems);
      if (!Array.isArray(rows) || rows.length > 1000)
        throw new AppError(
          422,
          "Danh mục vượt giới hạn hoặc chưa ánh xạ đúng.",
        );
      options = rows
        .map((row) => ({
          value: String(readPath(row, f.valueField) ?? ""),
          label: String(readPath(row, f.textField) ?? ""),
        }))
        .filter((v) => v.value);
    }
    definitions.push({
      id: f.id,
      label: f.label,
      ...(options?.length ? { options } : {}),
    });
  }
  return definitions;
}
export function inferredMapping(html: string) {
  const aliases: Record<string, string> = {
    masinhvien: "code",
    masv: "code",
    mssv: "code",
    hoten: "fullName",
    hovaten: "fullName",
    hodem: "lastName",
    ten: "firstName",
    lop: "className",
    tenlop: "className",
    tinh: "province",
    tinhthanh: "province",
    tinhthanhpho: "province",
    xaphuong: "ward",
    phuongxa: "ward",
    diachi: "address",
    diachichitiet: "address",
  };
  const normalize = (s: string) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/gi, "d")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
  const mapping: Record<string, string> = {};
  for (const m of html.matchAll(
    /["']field["']\s*:\s*["']([A-Za-z_][A-Za-z0-9_]*)["'][^{}]{0,500}?["']title["']\s*:\s*["']([^"']+)["']/g,
  )) {
    const key = aliases[normalize(m[2])] || aliases[normalize(m[1])];
    if (key) mapping[key] = m[1];
  }
  return mapping;
}
export async function websitePage(
  client: WebsiteClient,
  html: string,
  p: WebsiteConfig,
  config: SourceConfig,
  filters: Record<string, string>,
  page: number,
  pageSize: number,
) {
  if (!p.dataPath)
    throw new AppError(
      422,
      "Đã mở màn hình nhưng chưa nhận diện được request danh sách. Quản trị cần hoàn thiện Ánh xạ màn hình từ request eOffice thực tế.",
    );
  if (
    !p.dataPath.startsWith("/") ||
    p.dataPath.startsWith("//") ||
    /[?#\\]/.test(p.dataPath)
  )
    throw new AppError(422, "Endpoint màn hình phải là đường dẫn nội bộ.");
  const params: Record<string, string> = {};
  const hidden = hiddenInputs(html);
  if (hidden.__RequestVerificationToken)
    params.__RequestVerificationToken = hidden.__RequestVerificationToken;
  for (const [id, value] of Object.entries(filters)) {
    const field = p.filters.find((f) => f.id === id);
    if (!field && value)
      throw new AppError(400, "Bộ lọc không thuộc màn hình nguồn.");
    if (field && value) params[field.param] = value;
  }
  params[p.pageParam] = String(page);
  params[p.sizeParam] = String(pageSize);
  const result = await client.request(
    p.dataPath,
    p.method,
    params,
    p.encoding,
    true,
  );
  if (isLogin(result.text)) throw new WebsiteAuthError();
  let payload: unknown;
  try {
    payload = JSON.parse(result.text);
  } catch {
    throw new AppError(
      422,
      "Màn hình chưa trả JSON danh sách tương thích. Cần khảo sát request thực tế; không coi HTML lỗi là dữ liệu.",
    );
  }
  const rows = readPath(payload, p.itemsPath),
    rawTotal = readPath(payload, p.totalPath);
  if (
    !Array.isArray(rows) ||
    rawTotal === undefined ||
    rawTotal === null ||
    rawTotal === ""
  )
    throw new AppError(
      422,
      "Chưa ánh xạ đúng danh sách hoặc tổng số dòng của màn hình.",
    );
  const total = Number(rawTotal);
  if (
    !Number.isSafeInteger(total) ||
    total < 0 ||
    rows.length > pageSize ||
    rows.length > total
  )
    throw new AppError(
      422,
      "Tổng số hoặc kích thước trang nguồn không hợp lệ.",
    );
  if ((page - 1) * pageSize < total && !rows.length)
    throw new AppError(422, "Nguồn trả trang rỗng trước tổng số bản ghi.");
  const mapping = Object.keys(config.mapping).length
    ? config.mapping
    : inferredMapping(html);
  if (
    !mapping.code ||
    (!mapping.fullName && (!mapping.lastName || !mapping.firstName))
  )
    throw new AppError(
      422,
      "Cần ánh xạ Mã sinh viên và Họ tên trong cấu hình nguồn Website.",
    );
  const students = rows.map((row) =>
    mappedStudent(row, { ...config, mapping }),
  );
  if (
    new Set(students.map((s) => s.code.toLowerCase())).size !== students.length
  )
    throw new AppError(422, "Nguồn có mã sinh viên trùng trong trang.");
  return {
    students,
    total,
    page,
    pageSize,
    fetchedAt: new Date().toISOString(),
  };
}

export async function websiteDetail(
  client: WebsiteClient,
  html: string,
  p: WebsiteConfig,
  config: SourceConfig,
  code: string,
) {
  if (!p.detailPath)
    throw new AppError(409, "Màn hình chưa khai báo endpoint hồ sơ chi tiết.");
  const result = await client.request(
    p.detailPath,
    "GET",
    { [p.detailParam]: code },
    "form",
    true,
  );
  if (isLogin(result.text)) throw new WebsiteAuthError();
  let data: unknown;
  try {
    data = JSON.parse(result.text);
  } catch {
    throw new AppError(422, "Hồ sơ chi tiết không trả JSON tương thích.");
  }
  const row = readPath(data, p.detailItemsPath);
  if (!row || typeof row !== "object" || Array.isArray(row))
    throw new AppError(422, "Chưa ánh xạ đúng đối tượng hồ sơ chi tiết.");
  const mapping = Object.keys(config.mapping).length
    ? config.mapping
    : inferredMapping(html);
  const student = mappedStudent(row, { ...config, mapping });
  if (student.code !== code)
    throw new AppError(422, "Mã hồ sơ chi tiết không khớp sinh viên yêu cầu.");
  return { student, fetchedAt: new Date().toISOString() };
}
