"use client";
import { useState } from "react";
import { Modal, Toggle } from "./ui";
import { type Institution, institutionSchema } from "@/lib/portal";
import { api } from "@/lib/client-api";
import { usePortal } from "./portal-provider";
export function InstitutionEditor({
  initial,
  onClose,
}: {
  initial?: Institution;
  onClose: () => void;
}) {
  const { context, refresh } = usePortal();
  const [form, setForm] = useState({
    slug: initial?.slug || "",
    code: initial?.code || "",
    name: initial?.name || "",
    color: initial?.color || "#2457e7",
    logo_url: initial?.logo_url || "",
    active: initial?.active ?? true,
    student_module: initial?.student_module ?? true,
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const parsed = institutionSchema.safeParse(form);
    if (!parsed.success) {
      setError(parsed.error.issues.map((i) => i.message).join(" "));
      return;
    }
    setBusy(true);
    try {
      await api(`/api/institutions${initial ? `/${initial.id}` : ""}`, {
        method: initial ? "PATCH" : "POST",
        body: JSON.stringify(form),
      });
      await refresh();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không lưu được đơn vị.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      title={initial ? "Chỉnh sửa đơn vị" : "Thêm đơn vị mới"}
      description="Cấu hình được lưu riêng, có thể chuyển workspace mà không phải nhập lại."
      onClose={onClose}
    >
      <form onSubmit={save} className="modal-form">
        <div className="modal-body">
          <div className="editor-grid">
            <label className="field">
              <span>Mã viết tắt *</span>
              <input
                required
                maxLength={20}
                value={form.code}
                onChange={(e) =>
                  setForm({ ...form, code: e.target.value.toUpperCase() })
                }
                placeholder="EPU"
              />
            </label>
            <label className="field">
              <span>Mã đường dẫn *</span>
              <input
                required
                minLength={2}
                pattern="[a-z][a-z0-9\-]*"
                maxLength={32}
                value={form.slug}
                disabled={!!initial && !context.user?.global_admin}
                onChange={(e) =>
                  setForm({ ...form, slug: e.target.value.toLowerCase() })
                }
                placeholder="epu"
              />
            </label>
            <label className="field full-width">
              <span>Tên đơn vị *</span>
              <input
                required
                maxLength={150}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Đại học Điện lực"
              />
            </label>
            <label className="field full-width">
              <span>URL logo (HTTPS, tùy chọn)</span>
              <input
                type="url"
                value={form.logo_url}
                onChange={(e) => setForm({ ...form, logo_url: e.target.value })}
                placeholder="https://..."
              />
            </label>
            <label className="field">
              <span>Màu nhận diện</span>
              <input
                type="color"
                value={form.color}
                onChange={(e) => setForm({ ...form, color: e.target.value })}
              />
            </label>
          </div>
          <Toggle
            label="Đơn vị hoạt động"
            checked={form.active}
            disabled={!!initial && !context.user?.global_admin}
            onChange={(v) => setForm({ ...form, active: v })}
            description="Chỉ quản trị tổng thay đổi trạng thái này."
          />
          <Toggle
            label="Bật phân hệ Sinh viên"
            checked={form.student_module}
            onChange={(v) => setForm({ ...form, student_module: v })}
          />
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
        </div>
        <div className="modal-footer">
          <button type="button" className="button" onClick={onClose}>
            Hủy
          </button>
          <button className="button primary" disabled={busy}>
            {busy ? "Đang lưu…" : "Lưu đơn vị"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
