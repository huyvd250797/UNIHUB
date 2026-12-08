"use client";
import { useEffect, useRef, useState } from "react";
import {
  Search,
  Download,
  Columns3,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useWorkspace } from "./workspace-provider";
import { PageHeading, Empty, Modal, Badge } from "./ui";
import { ColumnPicker } from "./column-picker";
import { api } from "@/lib/client-api";
import { createStudentWorkbook, downloadBuffer } from "@/lib/excel";
import {
  cellValue,
  labelFor,
  fields,
  type Student,
  type ColumnKey,
} from "@/lib/student";
import type { FilterDefinition } from "@/lib/website";
type Metadata = {
  source: { id: string; name: string };
  filters: FilterDefinition[];
  ready: boolean;
  message: string;
  screenPath: string;
  detailAvailable?: boolean;
};
type Result = {
  students: Student[];
  total: number;
  page: number;
  pageSize: number;
  fetchedAt: string;
};
export function WebsiteLookup() {
  const { unit, canExport, columns, setColumns, addExport } = useWorkspace();
  const [meta, setMeta] = useState<Metadata | null>(null),
    [draft, setDraft] = useState<Record<string, string>>({}),
    [applied, setApplied] = useState<Record<string, string>>({}),
    [result, setResult] = useState<Result | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [picker, setPicker] = useState(false),
    [draftColumns, setDraftColumns] = useState<ColumnKey[]>(columns),
    [detail, setDetail] = useState<Student | null>(null);
  const abort = useRef<AbortController | null>(null);
  const generation = useRef(0);
  const path = `/api/institutions/${unit?.id}/website`;
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    api<Metadata>(path + "/metadata", {
      method: "POST",
      body: "{}",
      signal: controller.signal,
    })
      .then(setMeta)
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => {
      controller.abort();
      abort.current?.abort();
      generation.current++;
    };
  }, [path]);
  const search = async (filters: Record<string, string>, page = 1) => {
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    const version = ++generation.current;
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const data = await api<Result>(path + "/search", {
        method: "POST",
        body: JSON.stringify({ filters, page, pageSize: 25 }),
        signal: controller.signal,
      });
      if (version === generation.current && !controller.signal.aborted) {
        setResult(data);
        setApplied({ ...filters });
      }
    } catch (e) {
      if (!controller.signal.aborted)
        setError(e instanceof Error ? e.message : "Không tra cứu được nguồn.");
    } finally {
      if (version === generation.current) setBusy(false);
    }
  };
  const exportRows = async () => {
    if (!result) return;
    setBusy(true);
    setError("");
    try {
      const data = await api<{ students: Student[] }>(path + "/export", {
        method: "POST",
        body: JSON.stringify({ filters: applied, columns }),
      });
      const buffer = await createStudentWorkbook(data.students, columns);
      const name = `UNIHUB-${unit?.code}-Sinh-Vien.xlsx`;
      downloadBuffer(buffer, name);
      addExport({
        id: crypto.randomUUID(),
        name,
        rows: data.students.length,
        columns: columns.length,
        created: new Date().toISOString(),
        scope: "Website · bộ lọc đã tìm",
        blob: new Blob([new Uint8Array(buffer)], {
          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        }),
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không xuất được dữ liệu.");
    } finally {
      setBusy(false);
    }
  };
  const openDetail = async (student: Student) => {
    if (!meta?.detailAvailable) {
      setDetail(student);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const data = await api<{ student: Student }>(path + "/detail", {
        method: "POST",
        body: JSON.stringify({ code: student.code }),
      });
      setDetail(data.student);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không tải được hồ sơ.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="website-search">
      <PageHeading
        eyebrow={`${unit?.code} / SINH VIÊN / WEBSITE`}
        title="Tra cứu sinh viên tại nguồn"
        description="Tìm kiếm trực tiếp trên màn hình eOffice đã liên kết. Phân trang và tổng kết quả lấy từ nguồn."
        actions={
          <button
            className="button primary"
            disabled={!canExport || !result?.total || busy || !columns.length}
            onClick={() => void exportRows()}
          >
            <Download size={16} />
            Xuất kết quả Excel
          </button>
        }
      />
      {loading && (
        <Empty
          title="Đang mở màn hình nguồn…"
          description="Đang kiểm tra phiên và lấy danh mục bộ lọc."
        />
      )}
      {meta && (
        <section className="panel host-policy">
          <Badge tone="blue">{meta.source.name}</Badge>
          <p className="muted">Màn hình: {meta.screenPath}</p>
          {!meta.ready && <p className="notice">{meta.message}</p>}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void search(draft);
            }}
          >
            <div className="editor-grid">
              {meta.filters.map((f) => (
                <label className="field" key={f.id}>
                  <span>{f.label}</span>
                  {f.options ? (
                    <select
                      aria-label={f.label}
                      value={draft[f.id] || ""}
                      onChange={(e) =>
                        setDraft({ ...draft, [f.id]: e.target.value })
                      }
                    >
                      <option value="">Tất cả</option>
                      {f.options.map((o) => (
                        <option value={o.value} key={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      maxLength={500}
                      value={draft[f.id] || ""}
                      onChange={(e) =>
                        setDraft({ ...draft, [f.id]: e.target.value })
                      }
                    />
                  )}
                </label>
              ))}
            </div>
            {!meta.filters.length && meta.ready && (
              <p className="muted">
                Chưa nhận diện bộ lọc của màn hình. Tìm kiếm hiện lấy kết quả
                không có điều kiện; quản trị có thể hoàn thiện ánh xạ.
              </p>
            )}
            <div className="row-actions">
              <button
                type="button"
                className="button"
                disabled={busy}
                onClick={() => setDraft({})}
              >
                Xóa điều kiện
              </button>
              <button className="button primary" disabled={!meta.ready || busy}>
                <Search size={16} />
                {busy ? "Đang xử lý…" : "Tìm kiếm"}
              </button>
            </div>
          </form>
        </section>
      )}
      {error && (
        <p className="error-banner" role="alert">
          {error}
        </p>
      )}
      {!loading && !meta && (
        <Empty
          title="Chưa mở được màn hình nguồn"
          description="Quản trị kiểm tra nguồn, đường dẫn, quyền tài khoản và trạng thái phiên. Không sử dụng dữ liệu demo thay cho lỗi kết nối."
        />
      )}
      {result && (
        <section className="panel results-panel">
          <div className="results-toolbar">
            <span className="results-meta">
              {result.total.toLocaleString("vi-VN")} hồ sơ · Trang {result.page}
            </span>
            <button
              className="button"
              onClick={() => {
                setDraftColumns([...columns]);
                setPicker(true);
              }}
            >
              <Columns3 size={16} />
              Chọn cột
            </button>
          </div>
          <p className="muted">
            Lấy lúc {new Date(result.fetchedAt).toLocaleString("vi-VN")} · Xuất
            Excel dùng bộ lọc của lần tìm kiếm này.
          </p>
          {result.students.length ? (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    {columns.map((k) => (
                      <th key={k}>{labelFor(k)}</th>
                    ))}
                    <th>Hồ sơ</th>
                  </tr>
                </thead>
                <tbody>
                  {result.students.map((s) => (
                    <tr key={s.code}>
                      {columns.map((k) => (
                        <td key={k}>{cellValue(s, k) || "—"}</td>
                      ))}
                      <td>
                        <button
                          className="button"
                          disabled={busy}
                          onClick={() => void openDetail(s)}
                        >
                          Xem
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty
              title="Không có kết quả"
              description="Nguồn không có sinh viên phù hợp điều kiện đã gửi."
            />
          )}
          <div className="pagination">
            <button
              className="button"
              disabled={busy || result.page <= 1}
              onClick={() => void search(applied, result.page - 1)}
            >
              <ChevronLeft size={16} />
              Trước
            </button>
            <span>
              Trang {result.page} /{" "}
              {Math.max(1, Math.ceil(result.total / result.pageSize))}
            </span>
            <button
              className="button"
              disabled={busy || result.page * result.pageSize >= result.total}
              onClick={() => void search(applied, result.page + 1)}
            >
              Sau
              <ChevronRight size={16} />
            </button>
          </div>
        </section>
      )}
      {picker && (
        <Modal
          title="Chọn cột kết quả và file Excel"
          onClose={() => setPicker(false)}
          wide
        >
          <div className="modal-body">
            <ColumnPicker
              students={result?.students || []}
              value={draftColumns}
              onChange={setDraftColumns}
            />
          </div>
          <div className="modal-footer">
            <button className="button" onClick={() => setPicker(false)}>
              Hủy
            </button>
            <button
              className="button primary"
              disabled={!draftColumns.length}
              onClick={() => {
                setColumns(draftColumns);
                setPicker(false);
              }}
            >
              Áp dụng
            </button>
          </div>
        </Modal>
      )}
      {detail && (
        <Modal
          title={detail.fullName}
          description={
            meta?.detailAvailable
              ? "Thông tin từ endpoint hồ sơ chi tiết đã khai báo."
              : "Thông tin trong kết quả nguồn đã trả. Trường trống là chưa được nguồn cung cấp/ánh xạ; quản trị có thể khai báo thêm endpoint hồ sơ chi tiết."
          }
          onClose={() => setDetail(null)}
          wide
        >
          <div className="modal-body">
            <dl className="details-grid">
              {fields.map((f) => (
                <div key={f.key}>
                  <dt>{f.label}</dt>
                  <dd>{detail[f.key] || "Chưa có dữ liệu"}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="modal-footer">
            <button className="button" onClick={() => setDetail(null)}>
              Đóng
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
