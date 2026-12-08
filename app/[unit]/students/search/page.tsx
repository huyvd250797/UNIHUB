"use client";
import { WebsiteLookup } from "@/components/website-lookup";
import { useState, useEffect } from "react";
import Link from "@/components/unit-link";
import {
  Download,
  Upload,
  Search,
  Columns3,
  ArrowDownUp,
  Eye,
  ChevronLeft,
  ChevronRight,
  X,
  Users,
} from "lucide-react";
import { PageHeading, Badge, Modal, Empty } from "@/components/ui";
import { useWorkspace } from "@/components/workspace-provider";
import { StudentFilters, FilterChips } from "@/components/student-filters";
import { ColumnPicker } from "@/components/column-picker";
import {
  filterStudents,
  sortStudents,
  cellValue,
  labelFor,
  type ColumnKey,
} from "@/lib/student";
export default function Lookup() {
  const {
    students,
    filters,
    setFilters,
    columns,
    setColumns,
    selected,
    setSelected,
    source,
  } = useWorkspace();
  const [sort, setSort] = useState<{
    key: ColumnKey;
    direction: "asc" | "desc";
  }>({ key: "code", direction: "asc" });
  const [pageState, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [picker, setPicker] = useState(false);
  const [draft, setDraft] = useState<ColumnKey[]>(columns);
  useEffect(() => {
    setPage(1);
  }, [filters, pageSize]);
  if (source.kind === "website") return <WebsiteLookup />;
  const filtered = sortStudents(
    filterStudents(students, filters),
    sort.key,
    sort.direction,
  );
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const page = Math.min(pageState, pages);
  const visible = filtered.slice((page - 1) * pageSize, page * pageSize);
  const currentChecked =
    visible.length > 0 && visible.every((s) => selected.includes(s.code));
  const togglePage = (checked: boolean) =>
    setSelected(
      checked
        ? [...new Set([...selected, ...visible.map((s) => s.code)])]
        : selected.filter((id) => !visible.some((s) => s.code === id)),
    );
  const toggle = (id: string, checked: boolean) =>
    setSelected(checked ? [...selected, id] : selected.filter((v) => v !== id));
  return (
    <>
      <PageHeading
        eyebrow="PHÂN HỆ / SINH VIÊN / TRA CỨU"
        title="Tra cứu hồ sơ sinh viên"
        description="Tìm đúng thông tin. Chọn đúng dữ liệu. Tạo báo cáo của bạn."
        actions={
          <>
            <Link className="button" href="/students/import">
              <Upload size={16} />
              Nhập Excel
            </Link>
            <Link className="button primary" href="/students/export">
              <Download size={16} />
              Xuất Excel
            </Link>
          </>
        }
      />
      <StudentFilters />
      <section className="panel results-panel">
        <div className="results-toolbar">
          <div className="search-input">
            <Search size={18} />
            <input
              aria-label="Tìm sinh viên"
              value={filters.query}
              onChange={(e) => {
                setFilters({ ...filters, query: e.target.value });
                setPage(1);
              }}
              placeholder="Tìm mã sinh viên, họ tên, lớp hoặc email..."
            />
            {filters.query && (
              <button
                className="icon-button"
                aria-label="Xóa tìm kiếm"
                onClick={() => setFilters({ ...filters, query: "" })}
              >
                <X size={15} />
              </button>
            )}
          </div>
          <button
            className="button"
            onClick={() => {
              setDraft([...columns]);
              setPicker(true);
            }}
          >
            <Columns3 size={16} />
            Chọn cột <span className="count-pill">{columns.length}</span>
          </button>
        </div>
        <FilterChips />
        <div className="results-meta">
          <span>
            <strong>{filtered.length.toLocaleString("vi-VN")}</strong> sinh viên{" "}
            <span className="muted">
              / {students.length.toLocaleString("vi-VN")} hồ sơ
            </span>
          </span>
          <div>
            <Badge tone={source.kind === "demo" ? "amber" : "green"}>
              {source.kind === "demo"
                ? "Dữ liệu minh họa"
                : source.kind === "live"
                  ? "Nguồn trực tiếp"
                  : source.kind === "excel"
                    ? "Excel trong phiên"
                    : "Chưa lấy dữ liệu"}
            </Badge>
          </div>
        </div>
        {filtered.length ? (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th className="check-cell">
                    <input
                      type="checkbox"
                      aria-label="Chọn trang hiện tại"
                      checked={currentChecked}
                      onChange={(e) => togglePage(e.target.checked)}
                    />
                  </th>
                  {columns.map((k) => (
                    <th key={k}>
                      <button
                        onClick={() => {
                          setSort({
                            key: k,
                            direction:
                              sort.key === k && sort.direction === "asc"
                                ? "desc"
                                : "asc",
                          });
                          setPage(1);
                        }}
                      >
                        {labelFor(k)}
                        <ArrowDownUp
                          size={12}
                          className={sort.key === k ? "sort-active" : ""}
                        />
                        {sort.key === k && (
                          <span className="sr-only">
                            {sort.direction === "asc" ? "tăng dần" : "giảm dần"}
                          </span>
                        )}
                      </button>
                    </th>
                  ))}
                  <th className="action-cell">
                    <span className="sr-only">Chi tiết</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.map((s) => (
                  <tr
                    key={s.code}
                    className={selected.includes(s.code) ? "selected" : ""}
                  >
                    <td className="check-cell">
                      <input
                        type="checkbox"
                        aria-label={`Chọn ${s.code}`}
                        checked={selected.includes(s.code)}
                        onChange={(e) => toggle(s.code, e.target.checked)}
                      />
                    </td>
                    {columns.map((k) => (
                      <td
                        key={k}
                        className={k === "address" ? "address-cell" : ""}
                      >
                        {k === "fullName" ? (
                          <Link
                            className="student-name"
                            href={`/students/${encodeURIComponent(s.code)}`}
                          >
                            <span className="mini-avatar">
                              {s.fullName.split(" ").at(-1)?.slice(0, 1)}
                            </span>
                            {s.fullName}
                          </Link>
                        ) : k === "code" ? (
                          <Link
                            className="code-link"
                            href={`/students/${encodeURIComponent(s.code)}`}
                          >
                            {s.code}
                          </Link>
                        ) : k === "status" && s.status ? (
                          <Badge
                            tone={s.status === "Đang học" ? "green" : "neutral"}
                          >
                            {s.status}
                          </Badge>
                        ) : (
                          cellValue(s, k) || (
                            <span className="missing">Chưa cập nhật</span>
                          )
                        )}
                      </td>
                    ))}
                    <td className="action-cell">
                      <Link
                        className="icon-button"
                        aria-label={`Xem hồ sơ ${s.code}`}
                        href={`/students/${encodeURIComponent(s.code)}`}
                      >
                        <Eye size={17} />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty
            title="Không tìm thấy sinh viên"
            description="Thử thay đổi từ khóa hoặc đặt lại bộ lọc để xem thêm kết quả."
          />
        )}
        <div className="table-footer">
          <span>
            {filtered.length
              ? `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, filtered.length)} / ${filtered.length} sinh viên`
              : "0 sinh viên"}
          </span>
          <div>
            <label className="page-size">
              Số dòng
              <select
                aria-label="Số dòng mỗi trang"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
              >
                {[15, 25, 50, 100].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <div className="pagination">
              <button
                className="icon-button"
                aria-label="Trang trước"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                <ChevronLeft size={17} />
              </button>
              <span>
                {page} / {pages}
              </span>
              <button
                className="icon-button"
                aria-label="Trang sau"
                disabled={page >= pages}
                onClick={() => setPage(page + 1)}
              >
                <ChevronRight size={17} />
              </button>
            </div>
          </div>
        </div>
      </section>
      {selected.length > 0 && (
        <div className="selection-bar">
          <span>
            <Users size={18} />
            <strong>{selected.length}</strong> sinh viên đã chọn
          </span>
          <div>
            <button
              className="text-button"
              onClick={() => setSelected(filtered.map((s) => s.code))}
            >
              Chọn tất cả {filtered.length} kết quả
            </button>
            <button className="button" onClick={() => setSelected([])}>
              Bỏ chọn
            </button>
            <Link
              href="/students/export?scope=selected"
              className="button primary"
            >
              <Download size={16} />
              Xuất đã chọn
            </Link>
          </div>
        </div>
      )}
      {picker && (
        <Modal
          title="Tùy chỉnh cột dữ liệu"
          description="Chọn trường hiển thị và sắp xếp thứ tự. Bao gồm các cột mở rộng từ Excel."
          onClose={() => setPicker(false)}
          wide
        >
          <div className="modal-body">
            <ColumnPicker
              students={students}
              value={draft}
              onChange={setDraft}
            />
            {!draft.length && (
              <p className="form-error">Chọn ít nhất một cột.</p>
            )}
          </div>
          <div className="modal-footer">
            <button className="button" onClick={() => setPicker(false)}>
              Hủy
            </button>
            <button
              className="button primary"
              disabled={!draft.length}
              onClick={() => {
                setColumns(draft);
                setPicker(false);
              }}
            >
              Áp dụng
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
