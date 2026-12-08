"use client";
import { ZodError } from "zod";
import { useState } from "react";
import { Modal, Toggle } from "./ui";
import { api } from "@/lib/client-api";
import {
  sourceSchema,
  defaultSource,
  type SourceInput,
  type SourcePublic,
} from "@/lib/portal";
import { websiteSchema } from "@/lib/website";
export function WebsiteEditor({
  form,
  setForm,
  initial,
  institutionId,
  demo,
  onClose,
  onSaved,
}: {
  form: SourceInput;
  setForm: (f: SourceInput) => void;
  initial?: SourcePublic;
  institutionId: string;
  demo: boolean;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const w = websiteSchema.parse(form.config.website || {});
  const [advanced, setAdvanced] = useState(JSON.stringify(w, null, 2)),
    [mapping, setMapping] = useState(
      JSON.stringify(form.config.mapping, null, 2),
    );
  const config = (key: string, value: unknown) =>
    setForm({ ...form, config: { ...form.config, [key]: value } });
  const website = (key: string, value: unknown) => {
    const updated = { ...w, [key]: value };
    config("website", updated);
    setAdvanced(JSON.stringify(updated, null, 2));
  };
  const secret = (key: string, value: string) =>
    setForm({ ...form, secret: { ...form.secret, [key]: value } });
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const profile = websiteSchema.parse({
        ...JSON.parse(advanced),
        screenPath: w.screenPath,
        screenEnabled: w.screenEnabled,
        gridId: w.gridId,
      });
      const data = sourceSchema.parse({
        ...form,
        config: {
          ...form.config,
          website: profile,
          mapping: JSON.parse(mapping),
        },
      });
      if (demo)
        throw Error("Đây là workspace minh họa, không lưu tài khoản nguồn.");
      await api(
        `/api/institutions/${institutionId}/sources${initial ? "/" + initial.id : ""}`,
        { method: initial ? "PATCH" : "POST", body: JSON.stringify(data) },
      );
      await onSaved();
      onClose();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Không lưu được nguồn Website.",
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      title={initial ? "Chỉnh sửa nguồn Website" : "Thêm nguồn Website"}
      description="Lưu địa chỉ và tài khoản của đơn vị. Đường dẫn màn hình được khai báo riêng; mật khẩu được mã hóa phía server."
      onClose={onClose}
      wide
    >
      <form onSubmit={save} className="modal-form">
        <div className="modal-body source-editor-body">
          <div className="editor-grid">
            <label className="field">
              <span>Tên nguồn *</span>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </label>
            <label className="field">
              <span>Loại nguồn</span>
              <select
                aria-label="Loại nguồn"
                value="website"
                onChange={(e) =>
                  setForm({
                    ...defaultSource(),
                    kind: e.target.value as SourceInput["kind"],
                    name: form.name,
                  })
                }
              >
                <option value="website">Website · eOffice EPU</option>
                <option value="api">REST API · JSON</option>
                <option value="postgres">PostgreSQL</option>
                <option value="mssql">SQL Server</option>
                <option value="mysql">MySQL</option>
              </select>
            </label>
            <label className="field full-width">
              <span>Địa chỉ website *</span>
              <input
                required
                aria-label="Địa chỉ website *"
                type="url"
                value={form.config.baseUrl}
                onChange={(e) => config("baseUrl", e.target.value)}
                placeholder="https://eoffice.epu.edu.vn/"
              />
              <small>
                Chỉ địa chỉ gốc. UNIHUB tự kết nối theo địa chỉ này; không cần
                khai báo hostname riêng.
              </small>
            </label>
            <label className="field">
              <span>Username</span>
              <input
                autoComplete="off"
                value={form.secret?.username || ""}
                onChange={(e) => secret("username", e.target.value)}
                placeholder={
                  initial?.has_secret ? "Để trống để giữ tài khoản đã lưu" : ""
                }
              />
            </label>
            <label className="field">
              <span>Password</span>
              <input
                type="password"
                autoComplete="new-password"
                value={form.secret?.password || ""}
                onChange={(e) => secret("password", e.target.value)}
                placeholder={
                  initial?.has_secret ? "Để trống để giữ mật khẩu đã lưu" : ""
                }
              />
            </label>
          </div>
          <hr />
          <span className="eyebrow">MÀN HÌNH TÍCH HỢP</span>
          <h3>Sinh viên → Tra cứu hồ sơ</h3>
          <label className="field">
            <span>Đường dẫn màn hình *</span>
            <input
              required
              aria-label="Đường dẫn màn hình *"
              value={w.screenPath}
              onChange={(e) => website("screenPath", e.target.value)}
              placeholder="/QLSV/HSSV_DanhSachHoSoSinhVien"
            />
            <small>
              UNIHUB ghép với địa chỉ website ở trên, dùng cùng phiên đăng nhập.
            </small>
          </label>
          <label className="field">
            <span>Mã bảng dữ liệu (tùy chọn)</span>
            <input
              aria-label="Mã bảng dữ liệu (tùy chọn)"
              value={w.gridId}
              onChange={(e) => website("gridId", e.target.value)}
              placeholder="Để trống khi màn hình chỉ có một bảng"
            />
            <small>
              Dùng ID bảng khi trang có nhiều bảng; không phải đường dẫn
              website.
            </small>
          </label>
          <Toggle
            checked={w.screenEnabled}
            onChange={(v) => website("screenEnabled", v)}
            label="Bật màn hình tra cứu"
          />
          <Toggle
            checked={form.enabled}
            onChange={(v) => setForm({ ...form, enabled: v })}
            label="Bật nguồn dữ liệu"
          />
          <Toggle
            checked={form.is_primary}
            onChange={(v) => setForm({ ...form, is_primary: v })}
            label="Dùng làm nguồn chính Sinh viên"
          />
          <details className="website-advanced">
            <summary>Ánh xạ kỹ thuật của màn hình · quản trị</summary>
            <p>
              Tự nhận diện cấu hình đọc Kendo khai báo trong HTML nếu đủ thông
              tin. Khi trang dùng JavaScript riêng, cần cấu hình từ request thực
              tế. Không nhập cookie/token/mật khẩu vào đây.
            </p>
            <label className="field">
              <span>Hồ sơ request màn hình (JSON)</span>
              <textarea
                aria-label="Hồ sơ request màn hình (JSON)"
                rows={16}
                value={advanced}
                onChange={(e) => setAdvanced(e.target.value)}
                spellCheck={false}
              />
            </label>
            <label className="field">
              <span>Ánh xạ trường sinh viên (JSON)</span>
              <textarea
                aria-label="Ánh xạ trường sinh viên (JSON)"
                rows={7}
                value={mapping}
                onChange={(e) => setMapping(e.target.value)}
                spellCheck={false}
              />
              <small>
                Ví dụ:{" "}
                {
                  '{"code":"MaSinhVien","fullName":"HoTen","className":"TenLop"}'
                }
                . Để {"{}"} để nhận diện cột Kendo có tiêu đề phù hợp; cần đối
                chiếu kết quả trước sử dụng.
              </small>
            </label>
          </details>
          <div className="notice">
            Connector eOffice EPU dùng đăng nhập form MVC. SSO, CAPTCHA/OTP, xác
            nhận thay thế phiên hoặc màn hình cần chạy JavaScript sẽ báo cần hỗ
            trợ riêng. Chưa có nghiệm thu dữ liệu EPU thật.
          </div>
          {error && (
            <p role="alert" className="form-error">
              {error}
            </p>
          )}
        </div>
        <div className="modal-footer">
          <button className="button" type="button" onClick={onClose}>
            Hủy
          </button>
          <button className="button primary" disabled={busy || demo}>
            {busy ? "Đang lưu…" : "Lưu cấu hình"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
