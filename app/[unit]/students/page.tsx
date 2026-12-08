"use client";
import Link from "@/components/unit-link";
import { useRouter } from "@/components/unit-link";
import {
  Users,
  GraduationCap,
  Layers3,
  FileWarning,
  Search,
  Upload,
  Download,
  ArrowUpRight,
  Info,
  Mail,
  MapPin,
} from "lucide-react";
import { useWorkspace } from "@/components/workspace-provider";
import {
  PageHeading,
  Stat,
  Bars,
  Select,
  Badge,
  FeatureLink,
} from "@/components/ui";
import {
  filterStudents,
  groupStudents,
  uniqueValues,
  blankFilters,
} from "@/lib/student";
export default function Overview() {
  const { students, source, filters, setFilters } = useWorkspace();
  const router = useRouter();
  const rows = filterStudents(students, filters);
  const faculty = groupStudents(rows, "faculty");
  const status = groupStudents(rows, "status");
  const missing = rows.filter((s) => !s.address || !s.email).length;
  const missingAddress = rows.filter((s) => !s.address).length;
  const missingEmail = rows.filter((s) => !s.email).length;
  const colors = ["#2457e7", "#24b6a2", "#ffb34d", "#8e76df", "#94a3b8"];
  let progress = 0;
  const gradient = status
    .map((v, i) => {
      const start = progress;
      progress += rows.length ? (v.value / rows.length) * 100 : 0;
      return `${colors[i % colors.length]} ${start}% ${progress}%`;
    })
    .join(",");
  const searchBy = (key: string, value: string) => {
    setFilters({ ...filters, [key]: value === "Chưa cập nhật" ? "" : value });
    router.push("/students/search");
  };
  return (
    <>
      <PageHeading
        eyebrow="PHÂN HỆ / SINH VIÊN / TỔNG QUAN"
        title="Tổng quan sinh viên"
        description="Một góc nhìn tổng thể, mọi thông tin cần thiết."
        actions={
          <>
            <Link className="button" href="/students/import">
              <Upload size={17} />
              Nhập Excel
            </Link>
            <Link className="button primary" href="/students/search">
              <Search size={17} />
              Tra cứu sinh viên
            </Link>
          </>
        }
      />
      <div className={`source-banner ${source.kind === "demo" ? "demo" : ""}`}>
        <Info size={18} />
        <span>
          {source.kind === "demo" ? (
            <>
              <strong>Chế độ minh họa.</strong> Các số liệu được tính từ{" "}
              {students.length} hồ sơ hư cấu. Nhập Excel để làm việc với dữ liệu
              của Boss.
            </>
          ) : (
            <>
              <strong>{source.name}</strong> ·{" "}
              {source.kind === "live"
                ? "Dữ liệu từ nguồn chính của đơn vị. Có thể tải lại để cập nhật."
                : source.kind === "excel"
                  ? "Excel chỉ có trong phiên. Xuất file trước khi tải lại hoặc đóng trang."
                  : "Chưa có dữ liệu nguồn. Liên hệ quản trị đơn vị để cấu hình kết nối."}
            </>
          )}
        </span>
        <Link href="/sources">
          Chi tiết <ArrowUpRight size={14} />
        </Link>
      </div>
      <section className="panel overview-filters">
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
          label="Trạng thái"
          value={filters.status}
          options={uniqueValues(students, "status")}
          onChange={(v) => setFilters({ ...filters, status: v })}
        />
        <button
          className="text-button"
          onClick={() => setFilters({ ...blankFilters })}
        >
          Đặt lại tất cả bộ lọc
        </button>
      </section>
      <div className="stats-grid">
        <Stat
          label="Sinh viên trong phạm vi lọc"
          value={rows.length}
          icon={Users}
          note={`${students.length.toLocaleString("vi-VN")} hồ sơ trong nguồn hiện tại`}
        />
        <Stat
          label="Đang học"
          value={rows.filter((s) => s.status === "Đang học").length}
          icon={GraduationCap}
          tone="teal"
          note="Theo giá trị trạng thái trong nguồn"
        />
        <Stat
          label="Lớp có sinh viên"
          value={uniqueValues(rows, "className").length}
          icon={Layers3}
          tone="purple"
          note="Không tính hồ sơ chưa có lớp"
        />
        <Stat
          label="Thiếu thông tin"
          value={missing}
          icon={FileWarning}
          tone="amber"
          note="Thiếu email hoặc địa chỉ chi tiết"
        />
      </div>
      <div className="dashboard-charts">
        <section className="panel chart-panel">
          <div className="panel-heading">
            <div>
              <h2>Phân bố theo khoa</h2>
              <p>Số sinh viên trong phạm vi đang lọc</p>
            </div>
            <Badge>{faculty.length} nhóm</Badge>
          </div>
          {faculty.length ? (
            <Bars
              items={faculty}
              onSelect={(name) => {
                if (name === "Chưa cập nhật") {
                  router.push("/students/search");
                  return;
                }
                searchBy("faculty", name);
              }}
            />
          ) : (
            <div className="empty">
              <p>Không có dữ liệu theo bộ lọc.</p>
            </div>
          )}
          <Link className="chart-link" href="/students/search">
            Khám phá danh sách <ArrowUpRight size={15} />
          </Link>
        </section>
        <section className="panel chart-panel">
          <div className="panel-heading">
            <div>
              <h2>Trạng thái học tập</h2>
              <p>Tỷ trọng theo số hồ sơ</p>
            </div>
            <span className="chart-icon">
              <GraduationCap size={20} />
            </span>
          </div>
          <div className="donut-layout">
            <div
              className="donut"
              role="img"
              aria-label={`Tổng ${rows.length} sinh viên. ${status.map((s) => `${s.name}: ${s.value}`).join(", ")}`}
              style={{
                background: rows.length
                  ? `conic-gradient(${gradient})`
                  : "var(--border)",
              }}
            >
              <div>
                <strong>{rows.length.toLocaleString("vi-VN")}</strong>
                <small>sinh viên</small>
              </div>
            </div>
            <div className="legend">
              {status.map((s, i) => (
                <button
                  onClick={() => {
                    if (s.name !== "Chưa cập nhật") searchBy("status", s.name);
                    else router.push("/students/search");
                  }}
                  key={s.name}
                >
                  <i style={{ background: colors[i % colors.length] }} />
                  <span>{s.name}</span>
                  <strong>{s.value}</strong>
                  <small>
                    {rows.length
                      ? ((s.value / rows.length) * 100).toFixed(1)
                      : "0"}
                    %
                  </small>
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>
      <div className="dashboard-bottom">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Chất lượng hồ sơ</h2>
              <p>Kiểm tra và bổ sung từ hệ thống nguồn</p>
            </div>
            <FileWarning size={19} />
          </div>
          <button
            className="quality-row"
            onClick={() => searchBy("missing", "email")}
          >
            <span className="icon-tile tiny blue">
              <Mail size={17} />
            </span>
            <span>Chưa có email</span>
            <Badge tone={missingEmail ? "amber" : "green"}>
              {missingEmail}
            </Badge>
            <ArrowUpRight size={16} />
          </button>
          <button
            className="quality-row"
            onClick={() => searchBy("missing", "address")}
          >
            <span className="icon-tile tiny teal">
              <MapPin size={17} />
            </span>
            <span>Chưa có địa chỉ chi tiết</span>
            <Badge tone={missingAddress ? "amber" : "green"}>
              {missingAddress}
            </Badge>
            <ArrowUpRight size={16} />
          </button>
          <p className="panel-note">Một hồ sơ có thể thiếu cả hai thông tin.</p>
        </section>
        <section className="panel quick-actions">
          <div className="panel-heading">
            <div>
              <h2>Bắt đầu công việc</h2>
              <p>Từ dữ liệu đến báo cáo chỉ trong vài bước</p>
            </div>
          </div>
          <div className="quick-actions-grid">
            <FeatureLink
              href="/students/search"
              title="Tra cứu hồ sơ"
              description="Tìm, lọc và xem chi tiết"
              icon={Search}
            />
            <FeatureLink
              href="/students/import"
              title="Nhập dữ liệu"
              description="Ánh xạ cột từ Excel"
              icon={Upload}
            />
            <FeatureLink
              href="/students/export"
              title="Xuất Excel"
              description="Chọn phạm vi và cột"
              icon={Download}
            />
          </div>
        </section>
      </div>
    </>
  );
}
