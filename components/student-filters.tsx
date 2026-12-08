"use client";
import { useState } from "react";
import { SlidersHorizontal, ChevronDown, RotateCcw, X } from "lucide-react";
import { useWorkspace } from "./workspace-provider";
import { Select } from "./ui";
import { uniqueValues, blankFilters } from "@/lib/student";
export function StudentFilters() {
  const { students, filters, setFilters } = useWorkspace();
  const [open, setOpen] = useState(true);
  return (
    <section className="panel filters-panel">
      <div className="filters-heading">
        <button onClick={() => setOpen(!open)} aria-expanded={open}>
          <SlidersHorizontal size={18} />
          <strong>Bộ lọc dữ liệu</strong>
          <ChevronDown size={16} className={open ? "rotate" : ""} />
        </button>
        <button
          className="text-button"
          onClick={() => setFilters({ ...blankFilters })}
        >
          <RotateCcw size={14} />
          Đặt lại
        </button>
      </div>
      {open && (
        <div className="filter-grid">
          <Select
            label="Khoa"
            value={filters.faculty}
            options={uniqueValues(students, "faculty")}
            onChange={(v) =>
              setFilters({ ...filters, faculty: v, className: "" })
            }
          />
          <Select
            label="Khóa"
            value={filters.course}
            options={uniqueValues(students, "course")}
            onChange={(v) => setFilters({ ...filters, course: v })}
          />
          <Select
            label="Lớp"
            value={filters.className}
            options={uniqueValues(
              filters.faculty
                ? students.filter((s) => s.faculty === filters.faculty)
                : students,
              "className",
            )}
            onChange={(v) => setFilters({ ...filters, className: v })}
          />
          <Select
            label="Trạng thái"
            value={filters.status}
            options={uniqueValues(students, "status")}
            onChange={(v) => setFilters({ ...filters, status: v })}
          />
          <Select
            label="Loại địa chỉ"
            value={filters.addressType}
            options={uniqueValues(students, "addressType")}
            onChange={(v) => setFilters({ ...filters, addressType: v })}
          />
          <Select
            label="Tỉnh / Thành phố"
            value={filters.province}
            options={uniqueValues(students, "province")}
            onChange={(v) => setFilters({ ...filters, province: v, ward: "" })}
          />
          <Select
            label="Xã / Phường"
            value={filters.ward}
            options={uniqueValues(
              filters.province
                ? students.filter((s) => s.province === filters.province)
                : students,
              "ward",
            )}
            onChange={(v) => setFilters({ ...filters, ward: v })}
          />
          <label className="field">
            <span>Kiểm tra thông tin</span>
            <span className="select-wrap">
              <select
                value={filters.missing}
                onChange={(e) =>
                  setFilters({ ...filters, missing: e.target.value })
                }
              >
                <option value="">Tất cả hồ sơ</option>
                <option value="email">Chưa có email</option>
                <option value="address">Chưa có địa chỉ chi tiết</option>
              </select>
              <ChevronDown size={15} />
            </span>
          </label>
          <div className="filter-help">
            Bộ lọc áp dụng ngay · Các điều kiện kết hợp đồng thời (AND).
          </div>
        </div>
      )}
    </section>
  );
}
export function FilterChips() {
  const { filters, setFilters } = useWorkspace();
  const labels: Record<string, string> = {
    query: "Tìm kiếm",
    faculty: "Khoa",
    course: "Khóa",
    className: "Lớp",
    province: "Tỉnh",
    ward: "Xã/phường",
    status: "Trạng thái",
    addressType: "Địa chỉ",
    missing: "Thiếu",
  };
  return (
    <div className="filter-chips">
      {Object.entries(filters)
        .filter(([, v]) => v)
        .map(([k, v]) => (
          <button
            className="filter-chip"
            key={k}
            onClick={() =>
              setFilters({
                ...filters,
                [k]: "",
                ...(k === "province" ? { ward: "" } : {}),
              })
            }
            aria-label={`Bỏ lọc ${labels[k]}`}
          >
            <span>
              {labels[k]}:{" "}
              {k === "missing" ? (v === "email" ? "Email" : "Địa chỉ") : v}
            </span>
            <X size={12} />
          </button>
        ))}
    </div>
  );
}
