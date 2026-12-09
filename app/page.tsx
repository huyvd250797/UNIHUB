"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronRight,
  Database,
  Download,
  Eye,
  EyeOff,
  FileCheck2,
  GraduationCap,
  Layers3,
  Link2,
  LoaderCircle,
  LockKeyhole,
  LogOut,
  Monitor,
  Moon,
  PanelLeftClose,
  RefreshCw,
  Search,
  ShieldCheck,
  Sun,
  Unplug,
  X,
  AlertCircle,
  Clock3,
  Table2,
} from "lucide-react";
import {
  SOURCE,
  VERSION,
  type SessionInfo,
  type Option,
  type PageResult,
  type Detail,
  type Proof,
} from "@/lib/contracts";
class ApiFailure extends Error {
  constructor(
    public code: string,
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
async function api<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch("/api/connector/" + path, {
    method: body === undefined ? "GET" : "POST",
    headers:
      body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  let data;
  try {
    data = await response.json();
  } catch {
    throw new ApiFailure(
      "NETWORK",
      "Không đọc được phản hồi. Vui lòng thử lại.",
      response.status,
    );
  }
  if (!response.ok)
    throw new ApiFailure(
      data.error?.code || "ERROR",
      data.error?.message || "Không hoàn tất yêu cầu.",
      response.status,
    );
  return data;
}
const format = (n: number) => n.toLocaleString("vi-VN");
const stamp = (date?: string) =>
  date
    ? new Date(date).toLocaleString("vi-VN", {
        timeZone: "Asia/Bangkok",
        hour: "2-digit",
        minute: "2-digit",
        day: "2-digit",
        month: "2-digit",
      })
    : "—";
const proofLabels = {
  running: "Đang kiểm chứng",
  complete: "Đã đọc đủ",
  incomplete: "Chưa đầy đủ",
  failed: "Chưa hoàn tất",
  cancelled: "Đã dừng",
};
export default function Home() {
  const [session, setSession] = useState<SessionInfo | null>(null),
    [restoring, setRestoring] = useState(true);
  const [username, setUsername] = useState(""),
    [password, setPassword] = useState(""),
    [showPassword, setShowPassword] = useState(false);
  const [pendingConfirmation, setPendingConfirmation] = useState(false);
  const [busy, setBusy] = useState(""),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const [courses, setCourses] = useState<Option[]>([]),
    [classes, setClasses] = useState<Option[]>([]);
  const [courseId, setCourseId] = useState(""),
    [classId, setClassId] = useState(""),
    [classSearch, setClassSearch] = useState("");
  const [result, setResult] = useState<PageResult | null>(null),
    [detail, setDetail] = useState<Detail | null>(null);
  const [proof, setProof] = useState<Proof | null>(null),
    [allAddresses, setAllAddresses] = useState(true),
    [expected, setExpected] = useState("");
  const [theme, setTheme] = useState("system"),
    [section, setSection] = useState("connection"),
    [mobileMenu, setMobileMenu] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const confirmDialog = useRef<HTMLDialogElement>(null);
  const proofRunning = proof?.state === "running";
  const disabled = !!busy || proofRunning;
  function resetData() {
    setSession(null);
    setCourses([]);
    setClasses([]);
    setClassId("");
    setCourseId("");
    setClassSearch("");
    setResult(null);
    setDetail(null);
    setProof(null);
    setExpected("");
    setPassword("");
    setUsername("");
  }
  function fail(e: unknown) {
    setError(
      e instanceof Error
        ? e.message
        : "Không hoàn tất yêu cầu. Vui lòng thử lại.",
    );
    if (e instanceof ApiFailure && e.status === 401) resetData();
  }
  async function loadFilters() {
    const data = await api<{ courses: Option[]; classes: Option[] }>("filters");
    setCourses(data.courses);
    setClasses(data.classes);
  }
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const value = await api<SessionInfo>("session");
        if (!active) return;
        setSession(value);
        const p = await api<{ proof: Proof | null }>("proof/status");
        if (!active) return;
        setProof(p.proof);
        if (p.proof) {
          setClassId(p.proof.classId);
          setClasses([{ value: p.proof.classId, label: p.proof.classLabel }]);
        }
        if (p.proof?.state !== "running") await loadFilters();
      } catch (e) {
        if (active && !(e instanceof ApiFailure && e.status === 401)) fail(e);
      } finally {
        if (active) setRestoring(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    const saved = localStorage.getItem("unihub-theme");
    if (["light", "dark", "system"].includes(saved || "")) setTheme(saved!);
  }, []);
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      document.documentElement.dataset.theme =
        theme === "system" ? (media.matches ? "dark" : "light") : theme;
    };
    apply();
    media.addEventListener("change", apply);
    localStorage.setItem("unihub-theme", theme);
    return () => media.removeEventListener("change", apply);
  }, [theme]);
  useEffect(() => {
    if (!session || !proofRunning) return;
    let active = true,
      loading = false;
    const timer = setInterval(async () => {
      if (loading) return;
      loading = true;
      try {
        const data = await api<{ proof: Proof | null }>("proof/status");
        if (active) setProof(data.proof);
      } catch (e) {
        if (active) fail(e);
      } finally {
        loading = false;
      }
    }, 2500);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [session, proofRunning]);
  useEffect(() => {
    if (detail) dialog.current?.showModal();
    else dialog.current?.close();
  }, [detail]);
  useEffect(() => {
    if (pendingConfirmation) confirmDialog.current?.showModal();
    else confirmDialog.current?.close();
  }, [pendingConfirmation]);
  async function login(e: FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    setBusy("login");
    const secret = password;
    setPassword("");
    try {
      const info = await api<SessionInfo & { pendingConfirmation?: boolean }>(
        "login",
        { username, password: secret },
      );
      if (info.pendingConfirmation) {
        setPendingConfirmation(true);
        return;
      }
      setSession(info);
      await loadFilters();
      setNotice("Đã mở phiên eOffice riêng trên server. Chọn lớp để bắt đầu.");
    } catch (e) {
      fail(e);
    } finally {
      setBusy("");
    }
  }
  async function confirmLogin(agree: boolean) {
    setBusy("confirm");
    setError("");
    try {
      const info = await api<SessionInfo & { cancelled?: boolean }>(
        "login/confirm",
        { agree },
      );
      setPendingConfirmation(false);
      if (!info.cancelled) {
        setSession(info);
        await loadFilters();
        setNotice("Đã xác nhận và mở phiên eOffice trên app.");
      }
    } catch (e) {
      setPendingConfirmation(false);
      fail(e);
    } finally {
      setBusy("");
    }
  }
  async function logout() {
    setBusy("logout");
    setError("");
    try {
      await api("logout", {});
    } catch {
      setNotice(
        "Đã xóa phiên trên app. Nếu worker mất kết nối, phiên server sẽ tự hết hạn.",
      );
    } finally {
      resetData();
      setBusy("");
      setSection("connection");
    }
  }
  async function changeCourse(value: string) {
    setCourseId(value);
    setClassId("");
    setResult(null);
    setClassSearch("");
    setProof(null);
    setError("");
    setBusy("filters");
    try {
      const data = await api<{ classes: Option[] }>("classes", {
        courseId: value,
      });
      setClasses(data.classes);
    } catch (e) {
      setClasses([]);
      fail(e);
    } finally {
      setBusy("");
    }
  }
  async function query(page = 1) {
    setBusy("query");
    setError("");
    setNotice("");
    if (page === 1) setResult(null);
    try {
      const data = await api<PageResult>("students", { classId, page });
      setResult(data);
      setSection("students");
    } catch (e) {
      setResult(null);
      fail(e);
    } finally {
      setBusy("");
    }
  }
  async function readDetail(id: string) {
    setBusy("detail");
    setError("");
    try {
      setDetail(await api<Detail>("student", { id }));
    } catch (e) {
      fail(e);
    } finally {
      setBusy("");
    }
  }
  async function startProof() {
    setError("");
    setBusy("proof");
    setResult(null);
    try {
      const data = await api<{ proof: Proof }>("proof/start", {
        classId,
        allAddresses,
        manualExpected: expected === "" ? null : Number(expected),
      });
      setProof(data.proof);
      setSection("proof");
    } catch (e) {
      fail(e);
    } finally {
      setBusy("");
    }
  }
  async function cancelProof() {
    setBusy("cancel");
    try {
      await api("proof/cancel", {});
      setNotice("Đã gửi yêu cầu dừng. Đợi request đang chạy kết thúc.");
    } catch (e) {
      fail(e);
    } finally {
      setBusy("");
    }
  }
  function downloadProof() {
    if (!proof) return;
    const blob = new Blob(
      [
        JSON.stringify(
          {
            app: "UNIHUB",
            version: VERSION,
            source: SOURCE,
            environment: "user-operated",
            independentContentReview: false,
            proof,
          },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `UNIHUB-Proof-${proof.id}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function go(value: string) {
    setSection(value);
    setMobileMenu(false);
    document
      .getElementById(value)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  const selectedClass = classes.find((x) => x.value === classId);
  const filteredClasses = classes.filter((x) =>
    x.label
      .toLocaleLowerCase("vi")
      .includes(classSearch.toLocaleLowerCase("vi")),
  );
  const completion = proof?.expected
    ? Math.min(100, Math.round((proof.fetched / proof.expected) * 100))
    : proof?.state === "complete"
      ? 100
      : 0;
  return (
    <div className="app-shell">
      <aside
        className={`sidebar ${mobileMenu ? "open" : ""}`}
        aria-label="Điều hướng chính"
      >
        <a className="brand" href="/" aria-label="UNIHUB trang chủ">
          <span className="brand-icon">
            <Layers3 size={26} />
          </span>
          <span>
            UNIHUB<small>DATA WORKSPACE</small>
          </span>
        </a>
        <div className="workspace">
          <span className="institution-icon">
            <GraduationCap size={23} />
          </span>
          <div>
            Đại học Điện lực<small>EPU · eOffice</small>
          </div>
          <span className={`dot ${session ? "green" : ""}`} />
        </div>
        <div className="nav-label">KHÔNG GIAN LÀM VIỆC</div>
        <nav>
          <button
            className={section === "connection" ? "active" : ""}
            onClick={() => go("connection")}
          >
            <Link2 size={19} />
            Kết nối nguồn<span className="nav-count">01</span>
          </button>
          <button
            className={section === "students" ? "active" : ""}
            onClick={() => go("students")}
          >
            <GraduationCap size={20} />
            Sinh viên
          </button>
          <button
            className={section === "proof" ? "active" : ""}
            onClick={() => go("proof")}
          >
            <FileCheck2 size={19} />
            Kiểm chứng dữ liệu{proofRunning && <span className="dot green" />}
          </button>
        </nav>
        <div className="sidebar-note">
          <ShieldCheck size={23} />
          <strong>Kết nối có kiểm soát</strong>
          <p>Đọc dữ liệu trong phạm vi tài khoản eOffice của bạn.</p>
          <span>V0.1.0 · Connection Proof</span>
        </div>
        <div className="sidebar-bottom">
          <span className="dot" />
          <span>{session ? "Phiên server đang mở" : "Chưa kết nối nguồn"}</span>
        </div>
      </aside>
      {mobileMenu && (
        <button
          className="menu-backdrop"
          aria-label="Đóng điều hướng"
          onClick={() => setMobileMenu(false)}
        />
      )}
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumbs">
            <button
              className="icon-button menu-toggle"
              aria-label="Mở điều hướng"
              onClick={() => setMobileMenu(!mobileMenu)}
            >
              <PanelLeftClose size={20} />
            </button>
            <span>Không gian dữ liệu</span>
            <ChevronRight size={15} />
            <strong>Sinh viên</strong>
          </div>
          <div className="top-actions">
            <span className="version">V{VERSION}</span>
            <div className="theme-switch" aria-label="Giao diện">
              {[
                { id: "light", label: "Sáng", Icon: Sun },
                { id: "dark", label: "Tối", Icon: Moon },
                { id: "system", label: "Theo hệ thống", Icon: Monitor },
              ].map(({ id, label, Icon }) => (
                <button
                  key={id}
                  title={label}
                  aria-label={label}
                  aria-pressed={theme === id}
                  onClick={() => setTheme(id)}
                >
                  <Icon size={15} />
                </button>
              ))}
            </div>
            <span
              className="avatar"
              title={session?.username || "Chưa đăng nhập"}
            >
              {session?.username?.slice(0, 1).toUpperCase() || "U"}
            </span>
          </div>
        </header>
        <main>
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                <span />
                EPU DATA CONNECTION
              </div>
              <h1>Dữ liệu nguồn. Góc nhìn riêng.</h1>
              <p>
                Kết nối eOffice, truy vấn một lớp và kiểm chứng dữ liệu sinh
                viên.
              </p>
            </div>
            <span className={`status-pill ${session ? "success" : ""}`}>
              <span className={`dot ${session ? "green" : ""}`} />
              {restoring
                ? "Đang kiểm tra phiên"
                : session
                  ? "Đã kết nối eOffice"
                  : "Chưa kết nối"}
            </span>
          </div>
          <div className="proof-notice">
            <ShieldCheck size={18} />
            <span>
              <strong>Phiên bản kiểm chứng kết nối.</strong> Source đã có cơ chế
              đọc thật; kết nối độc lập EPU cần được nghiệm thu bằng tài khoản
              của Boss.
            </span>
          </div>
          {error && (
            <div className="alert error" role="alert">
              <AlertCircle size={19} />
              <span>{error}</span>
              <button
                aria-label="Đóng thông báo lỗi"
                onClick={() => setError("")}
              >
                <X size={17} />
              </button>
            </div>
          )}
          {notice && (
            <div className="alert info" role="status">
              <CheckCircle2 size={18} />
              <span>{notice}</span>
              <button aria-label="Đóng thông báo" onClick={() => setNotice("")}>
                <X size={17} />
              </button>
            </div>
          )}
          <div className="metric-grid">
            <div className="metric">
              <span className="metric-icon blue">
                <Database size={21} />
              </span>
              <div>
                <small>Nguồn dữ liệu</small>
                <strong>eOffice EPU</strong>
                <span>Đọc trực tiếp từ website</span>
              </div>
            </div>
            <div className="metric">
              <span className="metric-icon purple">
                <Table2 size={21} />
              </span>
              <div>
                <small>Phạm vi đang tra cứu</small>
                <strong>{selectedClass?.label || "Chưa chọn lớp"}</strong>
                <span>
                  {result
                    ? `${format(result.total)} sinh viên theo nguồn`
                    : "Chọn lớp từ danh mục eOffice"}
                </span>
              </div>
            </div>
            <div className="metric">
              <span className="metric-icon teal">
                <FileCheck2 size={21} />
              </span>
              <div>
                <small>Kiểm chứng gần nhất</small>
                <strong>
                  {proof ? proofLabels[proof.state] : "Chưa thực hiện"}
                </strong>
                <span>
                  {proof
                    ? `${format(proof.fetched)} sinh viên · ${proof.pages} trang`
                    : "Số lượng, phân trang và địa chỉ"}
                </span>
              </div>
            </div>
          </div>
          <section className="connection-grid section-anchor" id="connection">
            <div className="card connect-card">
              <div className="card-heading">
                <div className="step-number">01</div>
                <div>
                  <h2>
                    {session ? "Phiên kết nối của bạn" : "Đăng nhập eOffice"}
                  </h2>
                  <p>Tài khoản trường, không cần tài khoản mới.</p>
                </div>
                <LockKeyhole size={20} className="muted" />
              </div>
              {session ? (
                <div className="connected-panel">
                  <div className="connected-seal">
                    <ShieldCheck size={33} />
                  </div>
                  <h3>Đã kết nối với eOffice</h3>
                  <p>
                    Phiên của <strong>{session.username}</strong> đang được giữ
                    riêng trên server.
                  </p>
                  <dl>
                    <div>
                      <dt>Nguồn</dt>
                      <dd>eoffice.epu.edu.vn</dd>
                    </div>
                    <div>
                      <dt>Hết hạn phiên app</dt>
                      <dd>{stamp(session.expiresAt)}</dd>
                    </div>
                    <div>
                      <dt>Chế độ</dt>
                      <dd>
                        <span className="tag green-tag">Dữ liệu trực tiếp</span>
                      </dd>
                    </div>
                  </dl>
                  <button
                    className="button secondary full"
                    onClick={logout}
                    disabled={!!busy}
                  >
                    <LogOut size={16} />
                    {busy === "logout"
                      ? "Đang đóng phiên…"
                      : "Đăng xuất & đóng phiên"}
                  </button>
                  <p className="fine-print">
                    Phiên eOffice có thể hết hạn sớm hơn. App sẽ yêu cầu đăng
                    nhập lại.
                  </p>
                </div>
              ) : (
                <form onSubmit={login}>
                  <label className="field">
                    Địa chỉ nguồn
                    <div className="source-field">
                      <span className="dot green" />
                      <span>https://eoffice.epu.edu.vn</span>
                      <LockKeyhole size={14} />
                    </div>
                  </label>
                  <label className="field">
                    Tên đăng nhập
                    <input
                      name="username"
                      autoComplete="username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Tài khoản eOffice của bạn"
                      maxLength={50}
                      required
                      disabled={!!busy || restoring}
                    />
                  </label>
                  <label className="field">
                    Mật khẩu
                    <div className="password-field">
                      <input
                        name="password"
                        autoComplete="current-password"
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Nhập mật khẩu eOffice"
                        maxLength={1024}
                        required
                        disabled={!!busy || restoring}
                      />
                      <button
                        type="button"
                        aria-label={
                          showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"
                        }
                        onClick={() => setShowPassword(!showPassword)}
                      >
                        {showPassword ? (
                          <EyeOff size={18} />
                        ) : (
                          <Eye size={18} />
                        )}
                      </button>
                    </div>
                  </label>
                  <button
                    className="button primary full"
                    type="submit"
                    disabled={!!busy || restoring}
                  >
                    {busy === "login" ? (
                      <LoaderCircle className="spin" size={17} />
                    ) : (
                      <ArrowRight size={18} />
                    )}{" "}
                    {busy === "login"
                      ? "Đang xác thực với eOffice…"
                      : "Đăng nhập & kết nối"}
                  </button>
                  <p className="fine-print">
                    <LockKeyhole size={13} />
                    Mật khẩu chỉ dùng để đăng nhập, không ghi vào cơ sở dữ liệu.
                  </p>
                </form>
              )}
            </div>
            <div className="card flow-card">
              <div className="card-heading">
                <div>
                  <div className="eyebrow">MỘT APP · MỘT PHIÊN RIÊNG</div>
                  <h2>Từ nguồn đến dữ liệu đáng tin</h2>
                  <p>Mỗi bước có kết quả để đối chiếu.</p>
                </div>
                <span className="soft-icon">
                  <Layers3 size={22} />
                </span>
              </div>
              <div className="flow-visual">
                <div className="flow-node">
                  <span className="flow-logo">
                    <GraduationCap size={25} />
                  </span>
                  <strong>eOffice EPU</strong>
                  <small>Hệ thống nguồn</small>
                </div>
                <div className="flow-connector">
                  <span />
                  <ArrowRight size={18} />
                  <span />
                </div>
                <div className="flow-node target">
                  <span className="flow-logo">
                    <Layers3 size={25} />
                  </span>
                  <strong>UNIHUB</strong>
                  <small>Không gian dữ liệu riêng</small>
                </div>
              </div>
              <div className="flow-checks">
                {[
                  {
                    label: "Xác thực & giữ phiên",
                    description: "Dùng cơ chế đăng nhập của eOffice.",
                    ok: !!session,
                  },
                  {
                    label: "Truy vấn & phân trang",
                    description: "Đọc kết quả theo đúng lớp đã chọn.",
                    ok: !!result || !!proof?.pages,
                  },
                  {
                    label: "Đọc địa chỉ & đối chiếu",
                    description: "Giữ riêng địa chỉ thường trú và liên lạc.",
                    ok: !!proof?.detailsRead,
                  },
                ].map((x, i) => (
                  <div key={x.label}>
                    <span className={x.ok ? "step-check done" : "step-check"}>
                      {x.ok ? <Check size={14} /> : i + 1}
                    </span>
                    <div>
                      <strong>{x.label}</strong>
                      <p>{x.description}</p>
                    </div>
                    {x.ok && <span className="mini-state">Đã thực hiện</span>}
                  </div>
                ))}
              </div>
              <div className="flow-footer">
                <ShieldCheck size={16} />
                Đọc theo quyền tài khoản · Không chỉnh sửa hồ sơ nguồn
              </div>
            </div>
          </section>
          <section className="card section-anchor" id="students">
            <div className="section-heading">
              <div className="heading-group">
                <span className="step-number">02</span>
                <div>
                  <h2>Tra cứu sinh viên theo lớp</h2>
                  <p>Danh mục lấy từ eOffice sau khi đăng nhập.</p>
                </div>
              </div>
              <span className="tag">DỮ LIỆU TRỰC TIẾP</span>
            </div>
            {!session ? (
              <div className="empty-state compact">
                <span className="empty-icon">
                  <Unplug size={26} />
                </span>
                <div>
                  <h3>Kết nối để mở danh mục lớp</h3>
                  <p>Đăng nhập eOffice ở bước 01 để bắt đầu truy vấn.</p>
                </div>
              </div>
            ) : (
              <>
                <form
                  className="query-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void query();
                  }}
                >
                  <label className="field">
                    Khóa học
                    <select
                      value={courseId}
                      onChange={(e) => void changeCourse(e.target.value)}
                      disabled={disabled}
                    >
                      <option value="">Theo danh mục hiện tại</option>
                      {courses.map((x) => (
                        <option key={x.value} value={x.value}>
                          {x.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field class-search">
                    Tìm tên lớp
                    <input
                      placeholder="Ví dụ: D21CNPM"
                      value={classSearch}
                      onChange={(e) => setClassSearch(e.target.value)}
                      disabled={disabled}
                    />
                  </label>
                  <label className="field class-select">
                    Lớp cần tra cứu <span className="required">*</span>
                    <select
                      value={classId}
                      required
                      onChange={(e) => {
                        setClassId(e.target.value);
                        setResult(null);
                        setProof(null);
                      }}
                      disabled={disabled}
                    >
                      <option value="">Chọn lớp từ nguồn</option>
                      {selectedClass &&
                        !filteredClasses.some((x) => x.value === classId) && (
                          <option value={selectedClass.value}>
                            {selectedClass.label}
                          </option>
                        )}
                      {filteredClasses.map((x) => (
                        <option key={x.value} value={x.value}>
                          {x.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    className="button primary"
                    type="submit"
                    disabled={disabled || !classId}
                  >
                    {busy === "query" ? (
                      <LoaderCircle className="spin" size={17} />
                    ) : (
                      <Search size={17} />
                    )}
                    Tra cứu
                  </button>
                </form>
                <div className="query-meta">
                  <span>
                    {format(filteredClasses.length)} lớp trong danh mục hiện tại
                    · Luôn chọn một lớp để giới hạn truy vấn.
                  </span>
                  <button
                    className="text-button"
                    disabled={disabled}
                    onClick={async () => {
                      setBusy("filters");
                      setError("");
                      try {
                        await loadFilters();
                      } catch (e) {
                        fail(e);
                      } finally {
                        setBusy("");
                      }
                    }}
                  >
                    <RefreshCw size={13} />
                    Tải lại danh mục
                  </button>
                </div>
                {result ? (
                  <>
                    <div className="results-heading">
                      <strong>
                        Kết quả tra cứu{" "}
                        <span className="count-badge">
                          {format(result.total)}
                        </span>
                      </strong>
                      <span>
                        <Clock3 size={13} />
                        {stamp(result.fetchedAt)}
                      </span>
                    </div>
                    {result.items.length ? (
                      <div className="table-scroll">
                        <table>
                          <thead>
                            <tr>
                              <th>Mã sinh viên</th>
                              <th>Họ và tên</th>
                              <th>Lớp</th>
                              <th>Khoa / Ngành</th>
                              <th>Giới tính</th>
                              <th />
                            </tr>
                          </thead>
                          <tbody>
                            {result.items.map((s) => (
                              <tr key={s.id}>
                                <td>
                                  <button
                                    className="student-code"
                                    disabled={disabled}
                                    onClick={() => void readDetail(s.id)}
                                  >
                                    {s.code}
                                  </button>
                                </td>
                                <td>
                                  <strong>{s.name}</strong>
                                  <small>
                                    {s.birthDate || "Chưa có ngày sinh"}
                                  </small>
                                </td>
                                <td>
                                  <span className="class-tag">
                                    {s.className || "—"}
                                  </span>
                                </td>
                                <td>
                                  {s.faculty || "—"}
                                  <small>{s.major || "—"}</small>
                                </td>
                                <td>{s.gender || "—"}</td>
                                <td>
                                  <button
                                    className="icon-button"
                                    title="Xem địa chỉ"
                                    aria-label={`Xem địa chỉ ${s.code}`}
                                    disabled={disabled}
                                    onClick={() => void readDetail(s.id)}
                                  >
                                    <ArrowUpRight size={17} />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="empty-state compact">
                        <Search size={25} />
                        <div>
                          <h3>Không có sinh viên phù hợp</h3>
                          <p>Nguồn trả về 0 bản ghi cho điều kiện đang chọn.</p>
                        </div>
                      </div>
                    )}
                    <div className="pagination">
                      <span>
                        Trang {result.page}/{result.totalPages} ·{" "}
                        {result.items.length} dòng đang hiển thị
                      </span>
                      <div>
                        <button
                          className="button secondary small"
                          disabled={disabled || result.page === 1}
                          onClick={() => void query(1)}
                        >
                          Về trang đầu
                        </button>
                        <button
                          className="button secondary small"
                          disabled={
                            disabled || result.page >= result.totalPages
                          }
                          onClick={() => void query(result.page + 1)}
                        >
                          Trang kế tiếp
                          <ChevronRight size={15} />
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="empty-state">
                    <span className="empty-icon">
                      <Table2 size={28} />
                    </span>
                    <h3>
                      {busy === "query"
                        ? "Đang đọc dữ liệu từ eOffice…"
                        : "Dữ liệu sẽ xuất hiện tại đây"}
                    </h3>
                    <p>
                      Chọn lớp và bấm Tra cứu. App không hiển thị dữ liệu mẫu.
                    </p>
                  </div>
                )}
              </>
            )}
          </section>
          <section className="card section-anchor" id="proof">
            <div className="section-heading">
              <div className="heading-group">
                <span className="step-number">03</span>
                <div>
                  <h2>Kiểm chứng toàn bộ một lớp</h2>
                  <p>
                    Đọc lần lượt các trang, phát hiện trùng và kiểm tra địa chỉ.
                  </p>
                </div>
              </div>
              <FileCheck2 size={23} className="muted" />
            </div>
            <div className="proof-grid">
              <div className="proof-config">
                <label className="field">
                  Số sinh viên đối chiếu trên eOffice{" "}
                  <small className="optional">Không bắt buộc</small>
                  <input
                    type="number"
                    min="0"
                    max="1000000"
                    step="1"
                    placeholder="Nhập số lượng Boss thấy trên eOffice"
                    value={expected}
                    disabled={!session || disabled}
                    onChange={(e) => setExpected(e.target.value)}
                  />
                </label>
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={allAddresses}
                    onChange={(e) => setAllAddresses(e.target.checked)}
                    disabled={!session || disabled}
                  />
                  <span>
                    <strong>Đọc địa chỉ toàn bộ lớp</strong>
                    <small>Bỏ chọn để chỉ kiểm tra tối đa 3 hồ sơ mẫu.</small>
                  </span>
                </label>
                <p className="helper">
                  Lớp: <strong>{selectedClass?.label || "Chưa chọn"}</strong>.
                  Giới hạn bản thử: 500 sinh viên / 100 trang. Nếu chạm giới
                  hạn, kết quả ghi rõ chưa đầy đủ.
                </p>
                <div className="button-row">
                  {proofRunning ? (
                    <button
                      className="button secondary"
                      onClick={() => void cancelProof()}
                      disabled={!!busy}
                    >
                      Dừng kiểm chứng
                    </button>
                  ) : (
                    <button
                      className="button primary"
                      disabled={!session || disabled || !classId}
                      onClick={() => void startProof()}
                    >
                      <FileCheck2 size={17} />
                      Bắt đầu kiểm chứng
                    </button>
                  )}
                  {proof && proof.state !== "running" && (
                    <button
                      className="button secondary"
                      onClick={downloadProof}
                    >
                      <Download size={16} />
                      Biên bản JSON
                    </button>
                  )}
                </div>
              </div>
              <div className="proof-result">
                {proof ? (
                  <>
                    <div className="proof-result-title">
                      <span
                        className={`status-pill ${proof.state === "complete" ? "success" : ""}`}
                      >
                        {proofRunning ? (
                          <LoaderCircle size={14} className="spin" />
                        ) : (
                          <FileCheck2 size={15} />
                        )}{" "}
                        {proofLabels[proof.state]}
                      </span>
                      <span>{completion}% số dòng</span>
                    </div>
                    <progress
                      value={completion}
                      max={100}
                      aria-label="Tiến độ đọc sinh viên"
                    />
                    <div className="proof-counters">
                      <div>
                        <strong>
                          {format(proof.fetched)}
                          <small>
                            {" "}
                            /{" "}
                            {proof.expected === null
                              ? "—"
                              : format(proof.expected)}
                          </small>
                        </strong>
                        <span>Sinh viên đã đọc</span>
                      </div>
                      <div>
                        <strong>{proof.pages}</strong>
                        <span>Trang đã đọc</span>
                      </div>
                      <div>
                        <strong>
                          {proof.detailsRead}
                          <small> / {proof.detailTarget}</small>
                        </strong>
                        <span>Chi tiết đã đọc</span>
                      </div>
                      <div>
                        <strong>{proof.duplicateCount}</strong>
                        <span>Bản ghi trùng</span>
                      </div>
                    </div>
                    <p
                      className={
                        proof.state === "failed" || proof.state === "incomplete"
                          ? "proof-message warning"
                          : "proof-message"
                      }
                    >
                      {proof.message}
                    </p>
                    <div className="proof-meta">
                      <span>
                        Địa chỉ có dữ liệu: {proof.addressPresent} · Trống:{" "}
                        {proof.addressMissing}
                      </span>
                      <span>
                        Đối chiếu nhập tay:{" "}
                        {proof.manualCountMatches === null
                          ? "Chưa đối chiếu"
                          : proof.manualCountMatches
                            ? "Khớp"
                            : "Chênh lệch"}
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="proof-placeholder">
                    <span className="empty-icon">
                      <FileCheck2 size={29} />
                    </span>
                    <h3>Mỗi kết quả đều có bằng chứng</h3>
                    <p>
                      So số lượng đã đọc với tổng của nguồn; dữ liệu thiếu hoặc
                      đọc lỗi sẽ không được đánh dấu hoàn tất.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </section>
          <footer className="page-footer">
            <span>UNIHUB V{VERSION} · eOffice Connection Proof</span>
            <span>
              <LockKeyhole size={12} />
              Phiên riêng · Không lưu mật khẩu
            </span>
          </footer>
        </main>
      </div>
      <dialog
        ref={confirmDialog}
        className="confirm-panel"
        role="alertdialog"
        aria-labelledby="confirm-title"
        onCancel={(e) => {
          e.preventDefault();
          if (!busy) void confirmLogin(false);
        }}
      >
        <ShieldCheck size={30} />
        <h2 id="confirm-title">Xác nhận phiên đăng nhập</h2>
        <p>
          eOffice cho biết tài khoản đang đăng nhập ở thiết bị khác. Tiếp tục có
          thể thay thế phiên đang dùng. Boss có muốn đăng nhập trên app không?
        </p>
        <div className="button-row">
          <button
            autoFocus
            className="button secondary"
            disabled={!!busy}
            onClick={() => void confirmLogin(false)}
          >
            Không đồng ý
          </button>
          <button
            className="button primary"
            disabled={!!busy}
            onClick={() => void confirmLogin(true)}
          >
            {busy === "confirm" ? "Đang xử lý…" : "Đồng ý đăng nhập"}
          </button>
        </div>
        <small>Yêu cầu xác nhận tự hết hạn sau 2 phút.</small>
      </dialog>
      <dialog
        ref={dialog}
        className="detail-dialog"
        onCancel={() => setDetail(null)}
        onClick={(e) => {
          if (e.target === dialog.current) setDetail(null);
        }}
        aria-labelledby="detail-title"
      >
        {detail && (
          <>
            <div className="dialog-heading">
              <div>
                <div className="eyebrow">CHI TIẾT TỪ EOFFICE</div>
                <h2 id="detail-title">{detail.name}</h2>
                <p>
                  {detail.code} · {detail.className}
                </p>
              </div>
              <button
                className="icon-button"
                aria-label="Đóng chi tiết"
                onClick={() => setDetail(null)}
              >
                <X size={21} />
              </button>
            </div>
            <div className="dialog-body">
              <div className="detail-section">
                <h3>Hộ khẩu thường trú</h3>
                <dl className="address-grid">
                  <div>
                    <dt>Tỉnh / Thành phố</dt>
                    <dd>
                      {detail.address.permanentProvince ||
                        "Chưa có dữ liệu nguồn"}
                    </dd>
                  </div>
                  <div>
                    <dt>Quận / Huyện</dt>
                    <dd>
                      {detail.address.permanentDistrict ||
                        "Chưa có dữ liệu nguồn"}
                    </dd>
                  </div>
                  <div>
                    <dt>Xã / Phường</dt>
                    <dd>
                      {detail.address.permanentWard || "Chưa có dữ liệu nguồn"}
                    </dd>
                  </div>
                  <div className="wide">
                    <dt>Địa chỉ thường trú chi tiết</dt>
                    <dd>
                      {detail.address.permanentAddress ||
                        "Chưa có dữ liệu nguồn"}
                    </dd>
                  </div>
                </dl>
              </div>
              <div className="detail-section">
                <h3>Địa chỉ khác</h3>
                <dl className="address-grid">
                  <div className="wide">
                    <dt>Địa chỉ liên lạc</dt>
                    <dd>
                      {detail.address.contactAddress || "Chưa có dữ liệu nguồn"}
                    </dd>
                  </div>
                  <div className="wide">
                    <dt>Địa chỉ tạm trú</dt>
                    <dd>
                      {detail.address.temporaryAddress ||
                        "Chưa có dữ liệu nguồn"}
                    </dd>
                  </div>
                </dl>
              </div>
              <p className="helper">
                Giữ nguyên cách ghi địa chỉ của nguồn, chưa tự chuyển đổi đơn vị
                hành chính. Đọc lúc {stamp(detail.readAt)}.
              </p>
            </div>
            <div className="dialog-footer">
              <button
                className="button secondary"
                onClick={() => setDetail(null)}
              >
                Đóng
              </button>
            </div>
          </>
        )}
      </dialog>
    </div>
  );
}
