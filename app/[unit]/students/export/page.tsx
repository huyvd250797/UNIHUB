"use client";
import { api } from "@/lib/client-api";
import { useState, useEffect } from "react";
import Link from "@/components/unit-link";
import {
  Download,
  ArrowLeft,
  FileSpreadsheet,
  Info,
  LoaderCircle,
  CheckCircle2,
} from "lucide-react";
import { useWorkspace } from "@/components/workspace-provider";
import { PageHeading, Badge, Empty } from "@/components/ui";
import { ColumnPicker } from "@/components/column-picker";
import { FilterChips } from "@/components/student-filters";
import { filterStudents, cellValue, labelFor } from "@/lib/student";
import { createStudentWorkbook, downloadBuffer } from "@/lib/excel";
export default function ExportPage() {
  const {
    students,
    filters,
    selected,
    columns,
    setColumns,
    addExport,
    toast,
    source,
    unit,
    canExport,
  } = useWorkspace();
  const [scope, setScope] = useState("filtered");
  const [single, setSingle] = useState("");
  const [name, setName] = useState("Danh-sach-sinh-vien.xlsx");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("scope") === "selected") setScope("selected");
    if (params.get("student")) {
      setSingle(params.get("student")!);
      setScope("single");
      setName("Ho-so-sinh-vien.xlsx");
    }
  }, []);
  const filtered = filterStudents(students, filters);
  const rows =
    scope === "all"
      ? students
      : scope === "selected"
        ? students.filter((s) => selected.includes(s.code))
        : scope === "single"
          ? students.filter((s) => s.code === single)
          : filtered;
  const download = async () => {
    setError("");
    setSuccess(false);
    if (!name.trim() || /[\\/:*?"<>|]/.test(name)) {
      setError('Tên file không được trống hoặc chứa ký tự \\ / : * ? " < > |.');
      return;
    }
    if (!rows.length || !columns.length) {
      setError("Cần ít nhất một sinh viên và một cột dữ liệu.");
      return;
    }
    setBusy(true);
    try {
      const safeName = name.toLowerCase().endsWith(".xlsx")
        ? name.trim()
        : `${name.trim()}.xlsx`;
      let exportedRows = rows;
      if (!canExport) throw new Error("Chưa được cấp quyền xuất dữ liệu.");
      if (unit && !unit.demo) {
        const result = await api(`/api/institutions/${unit.id}/exports`, {
          method: "POST",
          body: JSON.stringify(
            source.kind === "live"
              ? {
                  scope,
                  codes: scope === "single" ? [single] : selected,
                  columns,
                  filters,
                }
              : { local: true, count: rows.length, columns: columns.length },
          ),
        });
        if (source.kind === "live") exportedRows = result.students;
      }
      const buffer = await createStudentWorkbook(exportedRows, columns);
      downloadBuffer(buffer, safeName);
      const bytes = new Uint8Array(buffer);
      addExport({
        id: crypto.randomUUID(),
        name: safeName,
        rows: exportedRows.length,
        columns: columns.length,
        created: new Date().toISOString(),
        scope:
          scope === "all"
            ? "Toàn bộ"
            : scope === "selected"
              ? "Đã chọn"
              : scope === "single"
                ? "Một hồ sơ"
                : "Theo bộ lọc",
        blob: new Blob([bytes], {
          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        }),
      });
      setSuccess(true);
      toast(`Đã tạo ${safeName} · ${exportedRows.length} sinh viên.`);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Không tạo được file. Hãy thử lại.",
      );
    } finally {
      setBusy(false);
    }
  };
  if (!canExport)
    return (
      <Empty
        title="Chưa được cấp quyền xuất dữ liệu"
        description="Liên hệ quản trị đơn vị để được cấp quyền xuất Excel."
        action={
          <Link className="button" href="/students/search">
            Về tra cứu
          </Link>
        }
      />
    );
  return (
    <>
      <PageHeading
        eyebrow="PHÂN HỆ / SINH VIÊN / XUẤT DỮ LIỆU"
        title="Tạo file Excel của bạn"
        description="Chọn đúng phạm vi, giữ đủ thông tin và xem trước khi tải xuống."
        actions={
          <Link className="button" href="/students/search">
            <ArrowLeft size={16} />
            Về danh sách
          </Link>
        }
      />
      <div className="notice">
        <Info size={18} />
        <span>
          {source.kind === "demo"
            ? "Bạn đang xuất dữ liệu minh họa."
            : source.kind === "live"
              ? "Quyền được kiểm tra lại và dữ liệu được lấy lại từ nguồn trước khi xuất."
              : "Excel được xử lý trong phiên trình duyệt."}{" "}
          Xuất tối đa 20.000 dòng/lần. Lịch sử giữ 10 file gần nhất trong phiên.
        </span>
      </div>
      <div className="export-layout">
        <div>
          <section className="panel export-section">
            <div className="section-title">
              <span className="step-number">1</span>
              <h2>Phạm vi dữ liệu</h2>
            </div>
            {[
              ["all", "Toàn bộ sinh viên", students.length],
              ["filtered", "Theo bộ lọc hiện tại", filtered.length],
              ["selected", "Các sinh viên đã chọn", selected.length],
              ...(single
                ? [
                    [
                      "single",
                      `Hồ sơ ${single}`,
                      students.some((s) => s.code === single) ? 1 : 0,
                    ],
                  ]
                : []),
            ].map(([value, label, count]) => (
              <label
                key={value}
                className={`radio-card ${scope === value ? "active" : ""}`}
              >
                <input
                  type="radio"
                  name="export-scope"
                  value={value}
                  checked={scope === value}
                  onChange={() => {
                    setScope(String(value));
                    setSuccess(false);
                  }}
                  disabled={value === "selected" && !selected.length}
                />
                <span>{label}</span>
                <Badge>{Number(count).toLocaleString("vi-VN")} dòng</Badge>
              </label>
            ))}
            {scope === "filtered" && <FilterChips />}
          </section>
          <section className="panel export-section">
            <div className="section-title">
              <span className="step-number">2</span>
              <h2>Chọn & sắp xếp cột</h2>
            </div>
            <ColumnPicker
              students={students}
              value={columns}
              onChange={(v) => {
                setColumns(v);
                setSuccess(false);
              }}
            />
          </section>
        </div>
        <aside>
          <section className="panel export-preview">
            <div className="section-title">
              <span className="step-number">3</span>
              <h2>Xem trước & xuất file</h2>
            </div>
            <div className="export-summary">
              <span className="icon-tile teal">
                <FileSpreadsheet size={24} />
              </span>
              <div>
                <strong>{rows.length.toLocaleString("vi-VN")} sinh viên</strong>
                <small>{columns.length} cột đã chọn · Excel (.xlsx)</small>
              </div>
            </div>
            <p className="muted small">Hiển thị 3 dòng và 3 cột đầu tiên</p>
            <div className="table-scroll">
              <table className="data-table preview-table">
                <thead>
                  <tr>
                    {columns.slice(0, 3).map((k) => (
                      <th key={k}>{labelFor(k)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, 3).map((s) => (
                    <tr key={s.code}>
                      {columns.slice(0, 3).map((k) => (
                        <td key={k}>{cellValue(s, k) || "—"}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <label className="field">
              <span>Tên file</span>
              <input
                aria-label="Tên file xuất"
                value={name}
                maxLength={120}
                onChange={(e) => setName(e.target.value)}
                placeholder="Danh-sach-sinh-vien.xlsx"
              />
            </label>
            <p className="panel-note">
              Mã sinh viên và các giá trị được ghi dạng văn bản để giữ số 0 ở
              đầu. File chỉ gồm các cột đã chọn.
            </p>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            {success && (
              <div className="success-note" role="status">
                <CheckCircle2 size={18} />
                Đã tạo file. <Link href="/students/history">Xem lịch sử</Link>
              </div>
            )}
            <div className="export-buttons">
              <Link className="button" href="/students/search">
                Hủy
              </Link>
              <button
                className="button primary"
                disabled={busy || !rows.length || !columns.length}
                onClick={download}
              >
                {busy ? (
                  <LoaderCircle size={16} className="spin" />
                ) : (
                  <Download size={16} />
                )}{" "}
                {busy ? "Đang tạo file..." : "Xuất Excel"}
              </button>
            </div>
          </section>
        </aside>
      </div>
    </>
  );
}
