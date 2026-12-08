"use client";
import { useState, useEffect, useCallback } from "react";
import { Plus, Users, Settings2, Trash2 } from "lucide-react";
import { useWorkspace } from "@/components/workspace-provider";
import { usePortal } from "@/components/portal-provider";
import { PageHeading, Empty, Toggle, Badge, Modal } from "@/components/ui";
import { InstitutionEditor } from "@/components/institution-editor";
import { api } from "@/lib/client-api";
export default function Settings() {
  const { unit, isManager } = useWorkspace();
  const portal = usePortal();
  const [tab, setTab] = useState("Nhận diện");
  const [members, setMembers] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("viewer");
  const [canExport, setCanExport] = useState(false);
  const [busy, setBusy] = useState(false);
  const [editor, setEditor] = useState(false);
  const [remove, setRemove] = useState<string | null>(null);
  const load = useCallback(async () => {
    if (!unit || unit.demo || !isManager) return;
    try {
      const [m, a] = await Promise.all([
        api(`/api/institutions/${unit.id}/members`),
        api(`/api/institutions/${unit.id}/audit`),
      ]);
      setMembers(m.members);
      setEvents(a.events);
      setError("");
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Không tải được quản trị đơn vị.",
      );
    }
  }, [unit?.id, isManager]);
  useEffect(() => {
    void load();
  }, [load]);
  if (!unit) return null;
  if (!isManager && !unit.demo)
    return (
      <Empty
        title="Cần quyền quản trị đơn vị"
        description="Tài khoản này chỉ được khai thác dữ liệu."
      />
    );
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api(`/api/institutions/${unit.id}/members`, {
        method: "POST",
        body: JSON.stringify({ email, role, can_export: canExport }),
      });
      setEmail("");
      await load();
      await portal.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không cấp được quyền.");
    } finally {
      setBusy(false);
    }
  };
  const deleteMember = async () => {
    setBusy(true);
    try {
      await api(`/api/institutions/${unit.id}/members`, {
        method: "DELETE",
        body: JSON.stringify({ user_id: remove }),
      });
      setRemove(null);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không thu hồi được quyền.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <PageHeading
        eyebrow={`${unit.code} / QUẢN TRỊ ĐƠN VỊ`}
        title={`Quản trị ${unit.code}`}
        description="Nhận diện, thành viên và nhật ký được quản lý riêng cho đơn vị."
      />
      {unit.demo && (
        <div className="notice">
          Chế độ minh họa: không lưu cấu hình hoặc cấp quyền thật.
        </div>
      )}
      <div className="tabs">
        {["Nhận diện", "Thành viên", "Nhật ký hoạt động"].map((t) => (
          <button
            key={t}
            className={tab === t ? "active" : ""}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>
      {error && (
        <p className="error-banner" role="alert">
          {error}
        </p>
      )}
      {tab === "Nhận diện" && (
        <section className="panel identity-panel">
          <span className="institution-mark" style={{ color: unit.color }}>
            {unit.code.slice(0, 3)}
          </span>
          <div>
            <h2>{unit.name}</h2>
            <p>
              /{unit.slug} · {unit.active ? "Đang hoạt động" : "Tạm ngừng"}
            </p>
            <Badge tone="blue">
              {unit.student_module
                ? "Phân hệ Sinh viên đã bật"
                : "Phân hệ Sinh viên chưa bật"}
            </Badge>
          </div>
          <button
            className="button"
            disabled={unit.demo}
            onClick={() => setEditor(true)}
          >
            <Settings2 size={16} />
            Chỉnh sửa đơn vị
          </button>
        </section>
      )}
      {tab === "Thành viên" && (
        <>
          <section className="panel membership-form">
            <h2>Cấp hoặc cập nhật quyền theo email</h2>
            <p>
              Tài khoản cần tồn tại trong UNIHUB. Chọn email đã mời và quyền tại
              đơn vị này.
            </p>
            <form onSubmit={save}>
              <div className="editor-grid">
                <label className="field">
                  <span>Email tài khoản</span>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </label>
                <label className="field">
                  <span>Vai trò</span>
                  <select
                    aria-label="Vai trò"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                  >
                    <option value="viewer">Người khai thác</option>
                    <option value="unit_admin">Quản trị đơn vị</option>
                  </select>
                </label>
              </div>
              <Toggle
                label="Cho phép xuất Excel"
                description="Quản trị đơn vị có quyền xuất theo vai trò."
                checked={canExport}
                onChange={setCanExport}
              />
              <div className="form-actions">
                <span />
                <button className="button primary" disabled={busy || unit.demo}>
                  <Plus size={16} />
                  Lưu quyền truy cập
                </button>
              </div>
            </form>
          </section>
          <section className="panel results-panel">
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Thành viên</th>
                    <th>Vai trò</th>
                    <th>Xuất dữ liệu</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {members.map((m) => (
                    <tr key={m.user_id}>
                      <td>{m.profile?.email || m.user_id}</td>
                      <td>
                        {m.role === "unit_admin"
                          ? "Quản trị đơn vị"
                          : "Người khai thác"}
                      </td>
                      <td>
                        {m.can_export || m.role === "unit_admin"
                          ? "Được phép"
                          : "Chưa cấp"}
                      </td>
                      <td>
                        <button
                          className="button"
                          disabled={m.user_id === portal.context.user?.id}
                          onClick={() => setRemove(m.user_id)}
                        >
                          <Trash2 size={14} />
                          Thu hồi
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!members.length && (
              <Empty
                title="Chưa có thành viên được cấp riêng"
                description="Quản trị tổng vẫn truy cập được tất cả đơn vị."
              />
            )}
          </section>
        </>
      )}
      {tab === "Nhật ký hoạt động" && (
        <section className="panel results-panel">
          <div className="results-toolbar">
            <h2>100 hoạt động gần nhất</h2>
            <button className="button" onClick={() => void load()}>
              Làm mới
            </button>
          </div>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Thời gian</th>
                  <th>Hoạt động</th>
                  <th>Chi tiết</th>
                </tr>
              </thead>
              <tbody>
                {events.map((e) => (
                  <tr key={e.id}>
                    <td>{new Date(e.created_at).toLocaleString("vi-VN")}</td>
                    <td>{e.action}</td>
                    <td className="audit-details">
                      {JSON.stringify(e.details)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!events.length && (
            <Empty
              title="Chưa có hoạt động"
              description="Các lần cấu hình nguồn, đọc và yêu cầu xuất dữ liệu sẽ được ghi nhận."
            />
          )}
        </section>
      )}
      {editor && (
        <InstitutionEditor initial={unit} onClose={() => setEditor(false)} />
      )}{" "}
      {remove && (
        <Modal
          title="Thu hồi quyền tại đơn vị?"
          description="Thành viên sẽ không còn truy cập đơn vị này sau khi quyền được kiểm tra lại."
          onClose={() => setRemove(null)}
        >
          <div className="modal-footer">
            <button className="button" onClick={() => setRemove(null)}>
              Hủy
            </button>
            <button
              className="button primary"
              disabled={busy}
              onClick={() => void deleteMember()}
            >
              Xác nhận thu hồi
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
