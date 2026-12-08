"use client";
import { useWorkspace } from "@/components/workspace-provider";
import { useState } from "react";
import Link from "@/components/unit-link";
import {
  Search,
  ArrowUpRight,
  GraduationCap,
  BookOpen,
  Wallet,
  BriefcaseBusiness,
  ClipboardList,
  Building2,
  Files,
  History,
  Database,
  ArrowRight,
  Layers3,
} from "lucide-react";
import { Badge, FeatureLink } from "@/components/ui";
import { fold } from "@/lib/student";
const modules = [
  {
    name: "Sinh viên",
    category: "Người học",
    description: "Tra cứu hồ sơ, khai thác dữ liệu và tạo báo cáo sinh viên.",
    icon: GraduationCap,
    tone: "blue",
    ready: true,
  },
  {
    name: "Đào tạo",
    category: "Đào tạo",
    description: "Chương trình học, lớp học phần và kết quả học tập.",
    icon: BookOpen,
    tone: "teal",
    ready: false,
  },
  {
    name: "Tài chính",
    category: "Vận hành",
    description: "Học phí, công nợ và báo cáo thu chi theo nhu cầu.",
    icon: Wallet,
    tone: "amber",
    ready: false,
  },
  {
    name: "Nhân sự",
    category: "Vận hành",
    description: "Hồ sơ đội ngũ, cơ cấu tổ chức và thống kê nhân sự.",
    icon: BriefcaseBusiness,
    tone: "purple",
    ready: false,
  },
  {
    name: "Tuyển sinh",
    category: "Người học",
    description: "Hồ sơ đăng ký, xét tuyển và quá trình nhập học.",
    icon: ClipboardList,
    tone: "cyan",
    ready: false,
  },
  {
    name: "Cơ sở vật chất",
    category: "Vận hành",
    description: "Phòng học, trang thiết bị và tình trạng sử dụng.",
    icon: Building2,
    tone: "slate",
    ready: false,
  },
];
export default function Home() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Tất cả");
  const { unit } = useWorkspace();
  const shown = modules
    .map((m) =>
      m.name === "Sinh viên" ? { ...m, ready: !!unit?.student_module } : m,
    )
    .filter(
      (m) =>
        (category === "Tất cả" || m.category === category) &&
        fold(`${m.name} ${m.description}`).includes(fold(query)),
    );
  return (
    <>
      <div className="home-intro">
        <div>
          <div className="eyebrow">
            <span className="status-dot green" /> KHÔNG GIAN LÀM VIỆC CÁ NHÂN
          </div>
          <h1>
            Dữ liệu rõ ràng.
            <br />
            <span>Quyết định dễ dàng.</span>
          </h1>
          <p>
            Tập trung dữ liệu, khám phá thông tin và tạo báo cáo
            <br className="desktop-break" /> theo cách của bạn. Bắt đầu với một
            phân hệ bên dưới.
          </p>
          <div className="intro-meta">
            <Badge tone="blue">
              <Layers3 size={13} /> Module Foundation
            </Badge>
            <span>
              {unit?.student_module
                ? "01 phân hệ đã sẵn sàng"
                : "Chưa bật phân hệ"}
            </span>
          </div>
        </div>
        <div className="intro-art" aria-hidden="true">
          <div className="orbit orbit-one" />
          <div className="orbit orbit-two" />
          <div className="art-card art-back">
            <div />
            <div />
            <div />
          </div>
          <div className="art-card art-front">
            <span className="art-head">
              <span className="art-dot" /> Workspace overview
            </span>
            <div className="art-stats">
              <span />
              <span />
              <span />
            </div>
            <div className="art-chart">
              {[35, 65, 48, 84, 60, 95, 78].map((h, i) => (
                <i key={i} style={{ height: h + "%" }} />
              ))}
            </div>
          </div>
          <span className="art-float">
            <GraduationCap size={24} />
          </span>
          <span className="art-spark">✦</span>
        </div>
      </div>
      <section className="module-section">
        <div className="section-heading">
          <div>
            <span className="eyebrow">KHÁM PHÁ WORKSPACE</span>
            <h2>Phân hệ dữ liệu</h2>
          </div>
          <span className="muted">Mở rộng theo nhu cầu của bạn</span>
        </div>
        <div className="module-toolbar">
          <div className="search-input">
            <Search size={18} />
            <input
              aria-label="Tìm phân hệ"
              placeholder="Tìm phân hệ, chức năng..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button className="text-button" onClick={() => setQuery("")}>
                Xóa
              </button>
            )}
          </div>
          <div className="segmented">
            {["Tất cả", "Người học", "Đào tạo", "Vận hành"].map((c) => (
              <button
                key={c}
                onClick={() => setCategory(c)}
                aria-pressed={category === c}
                className={category === c ? "active" : ""}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
        <div className="module-grid">
          {shown.map((m) => {
            const I = m.icon;
            return (
              <article
                key={m.name}
                className={`module-card ${m.ready ? "ready" : ""}`}
              >
                <div className="module-card-top">
                  <span className={`icon-tile ${m.tone}`}>
                    <I size={27} />
                  </span>
                  <Badge tone={m.ready ? "blue" : "neutral"}>
                    {m.ready ? "Đang hoạt động" : "Dự kiến"}
                  </Badge>
                </div>
                <h3>{m.name}</h3>
                <p>{m.description}</p>
                {m.ready ? (
                  <>
                    <div className="capability-tags">
                      <span>Hồ sơ</span>
                      <span>Dashboard</span>
                      <span>Excel</span>
                    </div>
                    <Link className="module-open" href="/students">
                      Mở phân hệ <ArrowRight size={19} />
                    </Link>
                  </>
                ) : (
                  <div className="module-future">
                    Đề xuất phát triển tiếp theo <ArrowUpRight size={16} />
                  </div>
                )}
              </article>
            );
          })}
        </div>
        {!shown.length && (
          <div className="empty panel">
            <h3>Không tìm thấy phân hệ</h3>
            <p>Thử từ khóa khác hoặc chọn nhóm Tất cả.</p>
          </div>
        )}
      </section>
      <section className="shared-tools">
        <div className="section-heading">
          <h2>Tiện ích dùng chung</h2>
          <span className="muted">Kết nối công việc, tối ưu thao tác</span>
        </div>
        <div className="utility-grid">
          <FeatureLink
            href="/students/reports"
            title="Mẫu báo cáo"
            description="Lộ trình báo cáo cá nhân hóa"
            icon={Files}
          />
          <FeatureLink
            href="/students/history"
            title="Lịch sử xuất file"
            description="Tải lại file trong phiên hiện tại"
            icon={History}
          />
          <FeatureLink
            href="/sources"
            title="Nguồn dữ liệu"
            description="Excel và kế hoạch kết nối hệ thống"
            icon={Database}
          />
        </div>
      </section>
    </>
  );
}
