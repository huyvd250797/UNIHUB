"use client";
import { useState, useEffect, useCallback } from "react";
import {
  Plus,
  Database,
  Plug,
  CheckCircle2,
  RefreshCw,
  Settings2,
  FileSpreadsheet,
} from "lucide-react";
import { useWorkspace } from "@/components/workspace-provider";
import { usePortal } from "@/components/portal-provider";
import { PageHeading, Badge, Empty, Modal } from "@/components/ui";
import { HostPolicy } from "@/components/host-policy";
import { SourceEditor } from "@/components/source-editor";
import { type SourcePublic } from "@/lib/portal";
import { api } from "@/lib/client-api";
import { type Student } from "@/lib/student";
import Link from "@/components/unit-link";
export default function Sources() {
  const { unit, isManager, resetDemo, students, source, invalidateData } =
    useWorkspace();
  const portal = usePortal();
  const [sources, setSources] = useState<SourcePublic[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [editor, setEditor] = useState<SourcePublic | null | undefined>(
    undefined,
  );
  const [busy, setBusy] = useState("");
  const [preview, setPreview] = useState<Student[] | null>(null);
  const [websiteMessage, setWebsiteMessage] = useState("");
  const [reset, setReset] = useState(false);
  const load = useCallback(async () => {
    if (!unit || unit.demo || !isManager) return;
    setLoading(true);
    setError("");
    try {
      const result = await api(`/api/institutions/${unit.id}/sources`);
      setSources(result.sources);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không tải được nguồn.");
    } finally {
      setLoading(false);
    }
  }, [unit?.id, isManager]);
  useEffect(() => {
    void load();
  }, [load]);
  if (!unit) return null;
  if (!isManager && !unit.demo)
    return (
      <Empty
        title="Chưa được cấp quyền cấu hình nguồn"
        description="Liên hệ quản trị đơn vị để thay đổi kết nối."
      />
    );
  const test = async (source: SourcePublic, reconnect = false) => {
    setBusy(source.id);
    setError("");
    try {
      const result = await api(
        `/api/institutions/${unit.id}/sources/${source.id}/test`,
        { method: "POST", body: JSON.stringify({ reconnect }) },
      );
      if (result.mode === "website") setWebsiteMessage(result.message);
      else setPreview(result.preview);
      await load();
      await portal.refresh();
    } catch (e) {
      await load();
      setError(e instanceof Error ? e.message : "Không kết nối được.");
    } finally {
      setBusy("");
    }
  };
  return (
    <>
      <PageHeading
        eyebrow={`${unit.code} / QUẢN LÝ NGUỒN`}
        title="Nguồn dữ liệu của đơn vị"
        description={`Cấu hình một lần, sử dụng lâu dài trong workspace ${unit.code}.`}
        actions={
          <button className="button primary" onClick={() => setEditor(null)}>
            <Plus size={17} />
            Thêm nguồn
          </button>
        }
      />
      {source.kind !== "unconfigured" && (
        <section className="panel source-help">
          <FileSpreadsheet size={22} />
          <div>
            <h2>{source.name}</h2>
            <p>
              {students.length} sinh viên ·{" "}
              {source.kind === "live"
                ? "Dữ liệu từ nguồn chính"
                : source.kind === "demo"
                  ? "Dữ liệu minh họa"
                  : "Excel trong phiên"}
            </p>
          </div>
        </section>
      )}
      {unit.demo && (
        <div className="notice">
          Workspace minh họa không lưu kết nối hoặc thông tin xác thực. Mở một
          đơn vị thật với tài khoản quản trị để cấu hình.
        </div>
      )}
      <div className="notice">
        Một đơn vị có thể lưu nhiều nguồn. Nguồn chính cung cấp dữ liệu cho Sinh
        viên. Sau khi lưu, kiểm tra kết nối và ánh xạ trước khi khai thác.
      </div>
      {!unit.demo && (
        <HostPolicy
          key={unit.id}
          institutionId={unit.id}
          canEdit={!!portal.context.user?.global_admin}
        />
      )}
      {websiteMessage && (
        <div className="notice" role="status">
          {websiteMessage}
        </div>
      )}
      {error && (
        <p className="error-banner" role="alert">
          {error}
        </p>
      )}
      {loading ? (
        <Empty title="Đang tải cấu hình…" description="" />
      ) : (
        <div className="source-grid">
          {sources.map((s) => (
            <section className="panel source-card" key={s.id}>
              <span className="icon-tile blue">
                {["api", "website"].includes(s.kind) ? (
                  <Plug size={24} />
                ) : (
                  <Database size={24} />
                )}
              </span>
              <h2>{s.name}</h2>
              <div className="source-badges">
                <Badge tone={s.is_primary ? "blue" : "neutral"}>
                  {s.is_primary ? "Nguồn chính" : "Nguồn bổ sung"}
                </Badge>
                <Badge
                  tone={
                    s.last_status === "connected"
                      ? "green"
                      : s.last_status === "error"
                        ? "red"
                        : "neutral"
                  }
                >
                  {!s.enabled
                    ? "Tạm ngừng"
                    : s.last_status === "connected"
                      ? "Đã kiểm tra"
                      : s.last_status === "needs_auth"
                        ? "Cần xác thực lại"
                        : s.last_status === "mapping_required"
                          ? "Chờ ánh xạ màn hình"
                          : s.last_status === "error"
                            ? "Kết nối lỗi"
                            : "Chưa kiểm tra"}
                </Badge>
              </div>
              <p>
                {s.kind === "website"
                  ? "Website · eOffice EPU"
                  : s.kind === "api"
                    ? "REST API"
                    : s.kind === "mssql"
                      ? "SQL Server"
                      : s.kind === "postgres"
                        ? "PostgreSQL"
                        : "MySQL"}{" "}
                ·{" "}
                {s.has_secret
                  ? "Đã lưu xác thực"
                  : "Chưa có thông tin xác thực"}
              </p>
              {s.last_checked_at && (
                <small className="muted">
                  Kiểm tra:{" "}
                  {new Date(s.last_checked_at).toLocaleString("vi-VN")}
                </small>
              )}
              {s.last_error && <p className="form-error">{s.last_error}</p>}
              {s.kind === "website" && (
                <p className="muted">
                  Màn hình: {s.config.website?.screenPath}
                </p>
              )}
              <div className="row-actions">
                <button className="button" onClick={() => setEditor(s)}>
                  <Settings2 size={15} />
                  Cấu hình
                </button>
                <button
                  className="button primary"
                  disabled={!!busy}
                  onClick={() => void test(s)}
                >
                  <RefreshCw
                    size={15}
                    className={busy === s.id ? "spin" : ""}
                  />
                  {busy === s.id
                    ? "Đang kiểm tra…"
                    : s.kind === "website"
                      ? "Kiểm tra kết nối"
                      : "Kiểm tra & xem trước"}
                </button>
                {s.kind === "website" && (
                  <button
                    className="button"
                    disabled={!!busy}
                    onClick={() => void test(s, true)}
                  >
                    Kết nối lại
                  </button>
                )}
              </div>
            </section>
          ))}
        </div>
      )}
      {!sources.length && !loading && (
        <section className="panel">
          <Empty
            title="Chưa có nguồn dữ liệu"
            description="Thêm REST API hoặc kết nối database chỉ đọc cho đơn vị này."
            action={
              <button className="button" onClick={() => setEditor(null)}>
                Cấu hình nguồn đầu tiên
              </button>
            }
          />
        </section>
      )}
      <section className="panel source-help">
        <FileSpreadsheet size={22} />
        <div>
          <h2>Chưa có kết nối trực tiếp?</h2>
          <p>
            Vẫn có thể nhập Excel để khai thác trong phiên của đơn vị hiện tại.
          </p>
        </div>
        <Link className="button" href="/students/import">
          Nhập Excel
        </Link>
      </section>
      <section className="panel reset-source">
        <div>
          <h2>
            {unit.demo
              ? "Trở về dữ liệu minh họa"
              : "Tải lại dữ liệu nguồn chính"}
          </h2>
          <p>
            Thay dữ liệu Excel trong phiên và xóa bộ lọc, lựa chọn, lịch sử tải
            lại file.
          </p>
        </div>
        <button className="button" onClick={() => setReset(true)}>
          {unit.demo ? "Khôi phục minh họa" : "Tải lại nguồn"}
        </button>
      </section>
      {reset && (
        <Modal
          title="Thay dữ liệu trong phiên?"
          onClose={() => setReset(false)}
        >
          <div className="modal-body">
            <p>
              Giữ file Excel gốc trước khi tiếp tục. Thao tác không thay cấu
              hình kết nối đã lưu.
            </p>
          </div>
          <div className="modal-footer">
            <button className="button" onClick={() => setReset(false)}>
              Hủy
            </button>
            <button
              className="button primary"
              onClick={() => {
                resetDemo();
                setReset(false);
              }}
            >
              Xác nhận
            </button>
          </div>
        </Modal>
      )}
      {editor !== undefined && (
        <SourceEditor
          institutionId={unit.id}
          initial={editor || undefined}
          demo={unit.demo}
          onClose={() => setEditor(undefined)}
          onSaved={async () => {
            invalidateData();
            await load();
            await portal.refresh();
          }}
        />
      )}
      {preview && (
        <Modal
          title="Kết nối thành công · Xem trước"
          description="Tối đa 5 hồ sơ đã ánh xạ. Kiểm tra dữ liệu trước khi dùng nguồn chính."
          onClose={() => setPreview(null)}
          wide
        >
          <div className="modal-body">
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Mã sinh viên</th>
                    <th>Họ tên</th>
                    <th>Lớp</th>
                    <th>Khoa</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.map((s) => (
                    <tr key={s.code}>
                      <td>{s.code}</td>
                      <td>{s.fullName}</td>
                      <td>{s.className}</td>
                      <td>{s.faculty}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!preview.length && (
              <p>Nguồn kết nối được nhưng hiện chưa có bản ghi.</p>
            )}
          </div>
          <div className="modal-footer">
            <button className="button" onClick={() => setPreview(null)}>
              Đóng
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
