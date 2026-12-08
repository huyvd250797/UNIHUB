"use client";
import Link from "@/components/unit-link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  Layers3,
  Building2,
  GraduationCap,
  LayoutGrid,
  ArrowLeft,
  LayoutDashboard,
  Search,
  ChartNoAxesCombined,
  Files,
  History,
  Upload,
  Database,
  Menu,
  X,
  Sun,
  Moon,
  Monitor,
  ChevronDown,
  ArrowUpRight,
  Info,
  Settings2,
  LogOut,
  RefreshCw,
  LoaderCircle,
  LockKeyhole,
} from "lucide-react";
import { useWorkspace } from "./workspace-provider";
import { usePortal } from "./portal-provider";
import { Badge, Modal } from "./ui";
import { demoInstitutions, RELEASE } from "@/lib/portal";
import { api } from "@/lib/client-api";
const nav = [
  ["/students", "Tổng quan", LayoutDashboard],
  ["/students/search", "Tra cứu hồ sơ", Search],
  ["/students/import", "Nhập dữ liệu", Upload],
  ["/students/statistics", "Thống kê", ChartNoAxesCombined],
  ["/students/reports", "Mẫu báo cáo", Files],
  ["/students/history", "Lịch sử xuất file", History],
  ["/sources", "Nguồn dữ liệu", Database],
  ["/settings", "Quản trị đơn vị", Settings2],
] as const;
export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    unit,
    source,
    theme,
    setTheme,
    dataLoading,
    dataError,
    refreshData,
    isManager,
    toast,
  } = useWorkspace();
  const portal = usePortal();
  const local = unit ? pathname.slice(unit.slug.length + 1) : pathname;
  const sidebar = !!unit && local !== "" && local !== "/";
  const [menu, setMenu] = useState(false);
  const [launcher, setLauncher] = useState<"units" | "modules" | null>(null);
  const [release, setRelease] = useState(false);
  const [account, setAccount] = useState(false);
  const units = [
    ...portal.context.institutions,
    ...(portal.context.demoEnabled ? demoInstitutions : []),
  ];
  const logout = async () => {
    try {
      await api("/api/auth/logout", { method: "POST", body: "{}" });
      setAccount(false);
      router.push("/");
      await portal.refresh();
      router.refresh();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Không đăng xuất được.");
    }
  };
  return (
    <>
      <a className="skip-link" href="#main">
        Đến nội dung chính
      </a>
      <header className="topbar">
        <Link href="/" className="brand" aria-label="UNIHUB — Trang chủ">
          <span className="brand-mark">
            <Layers3 size={24} />
          </span>
          <span>
            UNI<span className="brand-light">HUB</span>
            <small>DATA · INSIGHTS · CONNECTION</small>
          </span>
        </Link>
        <nav className="global-nav" aria-label="Điều hướng chung">
          <Link href="/" className={pathname === "/" ? "active" : ""}>
            Đơn vị
          </Link>
          {portal.context.user && (
            <Link
              href="/admin"
              className={pathname === "/admin" ? "active" : ""}
            >
              Quản lý
            </Link>
          )}
          {unit && (
            <Link
              href={`/${unit.slug}`}
              className={local === "" ? "active" : ""}
            >
              Phân hệ
            </Link>
          )}
        </nav>
        <div className="topbar-right">
          <button className="version" onClick={() => setRelease(true)}>
            V1.1.3<span>Multi-Institution</span>
          </button>
          <div className="theme-switch" aria-label="Chế độ giao diện">
            {[
              ["light", Sun, "Sáng"],
              ["dark", Moon, "Tối"],
              ["system", Monitor, "Hệ thống"],
            ].map(([key, Icon, label]) => {
              const I = Icon as typeof Sun;
              return (
                <button
                  key={key as string}
                  aria-label={`Giao diện ${label}`}
                  title={label as string}
                  aria-pressed={theme === key}
                  className={theme === key ? "active" : ""}
                  onClick={() => setTheme(key as string)}
                >
                  <I size={16} />
                </button>
              );
            })}
          </div>
          <button
            className="button institution-trigger"
            onClick={() => setLauncher("units")}
          >
            <Building2 size={16} />
            <span>{unit?.code || "Chọn đơn vị"}</span>
            <ChevronDown size={14} />
          </button>
          {unit && (
            <button
              className="button module-trigger"
              aria-label="Phân hệ"
              onClick={() => setLauncher("modules")}
            >
              <LayoutGrid size={16} />
              <span>Phân hệ</span>
            </button>
          )}
          <button
            className="user-avatar"
            aria-label="Tài khoản"
            onClick={() => setAccount(true)}
          >
            {portal.context.user?.email?.[0]?.toUpperCase() || "U"}
          </button>
          {sidebar && (
            <button
              className="icon-button mobile-menu"
              aria-label="Mở menu"
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          )}
        </div>
      </header>
      <div className={`app-layout ${sidebar ? "with-sidebar" : ""}`}>
        {sidebar && (
          <>
            <button
              className={`sidebar-scrim ${menu ? "open" : ""}`}
              aria-label="Đóng menu"
              onClick={() => setMenu(false)}
            />
            <aside className={`sidebar ${menu ? "open" : ""}`}>
              <Link
                className="back-modules"
                href={`/${unit!.slug}`}
                onClick={() => setMenu(false)}
              >
                <ArrowLeft size={16} />
                Phân hệ của {unit!.code}
              </Link>
              <div className="sidebar-title">
                <span className="icon-tile blue">
                  <GraduationCap size={24} />
                </span>
                <div>
                  <strong>Sinh viên</strong>
                  <small>{unit!.code} WORKSPACE</small>
                </div>
              </div>
              <div className="nav-label">KHÔNG GIAN LÀM VIỆC</div>
              <nav aria-label="Phân hệ Sinh viên">
                {nav
                  .filter(
                    ([href]) =>
                      !(href === "/settings" || href === "/sources") ||
                      isManager ||
                      unit?.demo,
                  )
                  .map(([href, title, Icon]) => {
                    const active =
                      href === "/students"
                        ? local === href
                        : local.startsWith(href) ||
                          (href === "/students/search" &&
                            /^\/students\/[^/]+$/.test(local) &&
                            !nav.some((n) => n[0] === local) &&
                            local !== "/students/export");
                    return (
                      <Link
                        key={href}
                        href={href}
                        className={active ? "active" : ""}
                        onClick={() => setMenu(false)}
                      >
                        <Icon size={18} />
                        {title}
                        {["/students/statistics", "/students/reports"].includes(
                          href,
                        ) && <span className="soon-dot" title="Theo roadmap" />}
                      </Link>
                    );
                  })}
              </nav>
              <div className="sidebar-bottom">
                <div className="source-mini">
                  <span
                    className={`status-dot ${source.kind === "live" ? "green" : "amber"}`}
                  />
                  <div>
                    <strong>
                      {source.kind === "live"
                        ? "Dữ liệu nguồn trực tiếp"
                        : source.kind === "website"
                          ? "Website · tra cứu tại nguồn"
                          : source.kind === "excel"
                            ? "Excel trong phiên"
                            : unit?.demo
                              ? "Workspace minh họa"
                              : "Chưa lấy dữ liệu"}
                    </strong>
                    <small>{unit!.name}</small>
                  </div>
                </div>
                <button
                  className="text-button"
                  onClick={() => setLauncher("units")}
                >
                  Chuyển đơn vị <ArrowUpRight size={14} />
                </button>
              </div>
            </aside>
          </>
        )}
        <main
          id="main"
          className={sidebar ? "main student-main" : "main home-main"}
        >
          {unit && (
            <div className="unit-context-strip">
              <span>
                <Building2 size={14} />
                <strong>{unit.code}</strong>
                <span>{unit.name}</span>
              </span>
              <Badge tone={unit.demo ? "amber" : "blue"}>
                {unit.demo
                  ? "Minh họa"
                  : unit.role === "viewer"
                    ? "Người khai thác"
                    : unit.role === "unit_admin"
                      ? "Quản trị đơn vị"
                      : "Quản trị tổng"}
              </Badge>
            </div>
          )}
          {local.startsWith("/students") && dataLoading && (
            <div className="notice" role="status">
              <LoaderCircle className="spin" size={18} />
              Đang lấy dữ liệu của {unit?.code}…
            </div>
          )}
          {local.startsWith("/students") && dataError && (
            <div className="error-banner" role="alert">
              <Info size={18} />
              <span>{dataError}</span>
              <button
                className="text-button"
                onClick={() => void refreshData()}
              >
                <RefreshCw size={14} />
                Thử lại
              </button>
            </div>
          )}
          {children}
          <footer className="page-footer">
            <span>
              <span
                className={`status-dot ${source.kind === "live" ? "green" : "amber"}`}
              />
              {unit
                ? `${unit.code} · ${source.name}`
                : "Cổng dữ liệu & báo cáo đa đơn vị"}
              {source.fetchedAt && (
                <span>
                  {" "}
                  · {new Date(source.fetchedAt).toLocaleString("vi-VN")}
                </span>
              )}
            </span>
            <button onClick={() => setRelease(true)}>UNIHUB · V1.1.3</button>
          </footer>
        </main>
      </div>
      {launcher && (
        <Modal
          title={launcher === "units" ? "Chuyển đơn vị" : "Phân hệ dữ liệu"}
          description={
            launcher === "units"
              ? "Dữ liệu và quyền được tách riêng theo từng đơn vị."
              : `Workspace ${unit?.code}`
          }
          onClose={() => setLauncher(null)}
        >
          <div className="modal-body launcher-list">
            {launcher === "units" ? (
              <>
                {units.map((u) => (
                  <Link
                    key={u.id}
                    href={`/${u.slug}`}
                    onClick={() => {
                      setLauncher(null);
                      setMenu(false);
                    }}
                  >
                    <span
                      className="institution-mark small-mark"
                      style={{ color: u.color }}
                    >
                      {u.code.slice(0, 3)}
                    </span>
                    <span>
                      <strong>{u.code}</strong>
                      <small>{u.name}</small>
                    </span>
                    <Badge tone={u.demo ? "amber" : "neutral"}>
                      {u.demo
                        ? "Minh họa"
                        : u.active
                          ? "Hoạt động"
                          : "Tạm ngừng"}
                    </Badge>
                  </Link>
                ))}
                {!units.length && (
                  <p>Đăng nhập để xem đơn vị được cấp quyền.</p>
                )}
                <Link href="/" onClick={() => setLauncher(null)}>
                  Về danh sách đơn vị <ArrowUpRight size={17} />
                </Link>
              </>
            ) : (
              <>
                {unit?.student_module && (
                  <Link href="/students" onClick={() => setLauncher(null)}>
                    <span className="icon-tile blue">
                      <GraduationCap />
                    </span>
                    <span>
                      <strong>Sinh viên</strong>
                      <small>Tra cứu, dashboard & xuất dữ liệu</small>
                    </span>
                    <ArrowUpRight size={18} />
                  </Link>
                )}
                {[
                  "Đào tạo",
                  "Tài chính",
                  "Nhân sự",
                  "Tuyển sinh",
                  "Cơ sở vật chất",
                ].map((x) => (
                  <div className="launcher-future" key={x}>
                    <LayoutGrid size={18} />
                    <span>{x}</span>
                    <Badge>Dự kiến</Badge>
                  </div>
                ))}
              </>
            )}
            <div className="launcher-theme">
              <h3>Giao diện</h3>
              <div>
                {[
                  ["light", "Sáng"],
                  ["dark", "Tối"],
                  ["system", "Hệ thống"],
                ].map(([key, label]) => (
                  <button
                    key={key}
                    className={`button ${theme === key ? "primary" : ""}`}
                    aria-pressed={theme === key}
                    onClick={() => setTheme(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="modal-footer">
            <button className="button" onClick={() => setLauncher(null)}>
              Đóng
            </button>
          </div>
        </Modal>
      )}
      {account && (
        <Modal title="Tài khoản UNIHUB" onClose={() => setAccount(false)}>
          <div className="modal-body">
            <h3>
              {portal.context.user?.name ||
                portal.context.user?.email ||
                "Chưa đăng nhập"}
            </h3>
            <p>
              {portal.context.user
                ? portal.context.user.email
                : "Bạn đang xem khu vực thiết lập/minh họa."}
            </p>
            {portal.context.user ? (
              <div className="account-actions">
                <Link
                  href="/reset-password"
                  className="button"
                  onClick={() => setAccount(false)}
                >
                  <LockKeyhole size={16} />
                  Đổi mật khẩu
                </Link>
                <button className="button" onClick={logout}>
                  <LogOut size={16} />
                  Đăng xuất
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                className="button primary"
                onClick={() => setAccount(false)}
              >
                Đăng nhập
              </Link>
            )}
          </div>
          <div className="modal-footer">
            <button className="button" onClick={() => setAccount(false)}>
              Đóng
            </button>
          </div>
        </Modal>
      )}
      {release && (
        <Modal
          title="UNIHUB V1.1.3"
          description={RELEASE}
          onClose={() => setRelease(false)}
        >
          <div className="modal-body release-list">
            <Badge tone="blue">MULTI-INSTITUTION WORKSPACE</Badge>
            <h3>Một cổng dữ liệu cho nhiều đơn vị</h3>
            <p>
              Đăng nhập và phân quyền; cấu hình nhiều trường; nguồn API/database
              riêng; nhập địa chỉ nguồn không cần cấp host; ánh xạ dữ liệu; bảo
              vệ thông tin xác thực ở backend.
            </p>
            <div className="notice">
              <Info size={18} />
              <span>
                Trường chưa cấu hình được hiển thị Chưa kết nối. EPU/DNTU ở khu
                vực minh họa không phải nguồn thật.
              </span>
            </div>
          </div>
          <div className="modal-footer">
            <button className="button" onClick={() => setRelease(false)}>
              Đóng
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
