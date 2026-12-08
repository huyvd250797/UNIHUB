"use client";
import Link from "next/link";
import { useState } from "react";
import {
  Building2,
  ArrowRight,
  Search,
  Plus,
  ShieldCheck,
  Database,
  LogIn,
  Settings2,
  FlaskConical,
} from "lucide-react";
import { usePortal } from "@/components/portal-provider";
import { PageHeading, Badge, Empty } from "@/components/ui";
import { demoInstitutions, type Institution } from "@/lib/portal";
import { fold } from "@/lib/student";
export default function Directory() {
  const { context, loading, error, refresh } = usePortal();
  const [query, setQuery] = useState("");
  if (loading)
    return (
      <Empty
        title="Đang tải UNIHUB…"
        description="Kiểm tra tài khoản và danh sách đơn vị được cấp quyền."
      />
    );
  const units = context.institutions.filter((u) =>
    fold(`${u.name} ${u.code}`).includes(fold(query)),
  );
  const cards = (items: Institution[]) => (
    <div className="institution-grid">
      {items.map((u) => (
        <article
          className="institution-card panel"
          key={u.id}
          style={{ borderTopColor: u.color }}
        >
          <div className="institution-top">
            {u.logo_url ? (
              <img
                src={u.logo_url}
                alt={`Logo ${u.code}`}
                width="48"
                height="48"
              />
            ) : (
              <span
                className="institution-mark"
                style={{ color: u.color, background: `${u.color}12` }}
              >
                {u.code.slice(0, 3)}
              </span>
            )}
            <Badge
              tone={
                u.demo
                  ? "amber"
                  : !u.active
                    ? "neutral"
                    : u.connection_status === "connected"
                      ? "green"
                      : "neutral"
              }
            >
              {u.demo
                ? "Minh họa"
                : !u.active
                  ? "Tạm ngừng"
                  : u.connection_status === "connected"
                    ? "Đã kiểm tra nguồn"
                    : "Chưa kết nối"}
            </Badge>
          </div>
          <div className="eyebrow">{u.code}</div>
          <h2>{u.name}</h2>
          <p>
            {u.demo
              ? "Workspace hư cấu để thử giao diện."
              : u.source_name || "Chưa cấu hình nguồn chính."}
          </p>
          <div className="institution-capabilities">
            <span>
              <Database size={13} />
              {u.student_module ? "Sinh viên" : "Chưa bật phân hệ"}
            </span>
            <span>
              <ShieldCheck size={13} />
              {u.role === "viewer"
                ? "Người khai thác"
                : u.role === "unit_admin"
                  ? "Quản trị đơn vị"
                  : "Quản trị tổng"}
            </span>
          </div>
          <Link className="module-open" href={`/${u.slug}`}>
            Mở workspace <ArrowRight size={17} />
          </Link>
        </article>
      ))}
    </div>
  );
  return (
    <>
      <PageHeading
        eyebrow="UNIHUB / KHÔNG GIAN ĐA ĐƠN VỊ"
        title="Một cổng kết nối. Nhiều đơn vị."
        description="Chọn trường để mở phân hệ, tra cứu dữ liệu và tạo báo cáo đúng phạm vi."
        actions={
          context.user ? (
            <Link className="button" href="/admin">
              <Settings2 size={17} />
              Quản lý đơn vị
            </Link>
          ) : (
            <Link className="button primary" href="/login">
              <LogIn size={17} />
              Đăng nhập
            </Link>
          )
        }
      />
      {error && (
        <div className="error-banner" role="alert">
          {error}
          <button className="text-button" onClick={() => void refresh()}>
            Thử lại
          </button>
        </div>
      )}
      {context.mode === "setup" && (
        <div className="setup-panel panel">
          <span className="icon-tile blue">
            <Building2 size={25} />
          </span>
          <div>
            <h2>Chào mừng đến với UNIHUB</h2>
            <p>
              Cấu hình dịch vụ tài khoản và kho đơn vị để bắt đầu làm việc với
              dữ liệu thật. Hướng dẫn thiết lập nằm trong README của source.
            </p>
            <details>
              <summary>Thông tin cấu hình còn thiếu</summary>
              <ul>
                {context.missing?.map((k) => (
                  <li key={k}>
                    <code>{k}</code>
                  </li>
                ))}
              </ul>
            </details>
          </div>
        </div>
      )}
      {context.user && (
        <>
          <div className="directory-toolbar">
            <div className="search-input">
              <Search size={18} />
              <input
                aria-label="Tìm đơn vị"
                placeholder="Tìm tên trường hoặc mã đơn vị..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <span className="muted">{units.length} đơn vị được cấp quyền</span>
          </div>
          {units.length ? (
            cards(units)
          ) : (
            <Empty
              title="Chưa có đơn vị trong phạm vi truy cập"
              description="Quản trị tổng tạo đơn vị và cấp quyền cho tài khoản. Không tự động hiển thị EPU hoặc DNTU như dữ liệu thật."
              action={
                context.user.global_admin ? (
                  <Link className="button primary" href="/admin">
                    <Plus size={16} />
                    Thêm đơn vị
                  </Link>
                ) : undefined
              }
            />
          )}
        </>
      )}
      {context.mode === "live" && !context.user && (
        <Empty
          title="Đăng nhập để chọn đơn vị"
          description="Chỉ những trường được cấp quyền cho tài khoản mới xuất hiện sau khi đăng nhập."
          action={
            <Link href="/login" className="button primary">
              Đăng nhập UNIHUB
            </Link>
          }
        />
      )}
      {context.demoEnabled && (
        <section className="demo-directory">
          <div className="section-heading">
            <div>
              <div className="eyebrow">KHU VỰC MINH HỌA</div>
              <h2>
                <FlaskConical size={19} />
                Trải nghiệm giao diện
              </h2>
            </div>
            <Badge tone="amber">Không phải dữ liệu thật</Badge>
          </div>
          {cards(demoInstitutions)}
        </section>
      )}
    </>
  );
}
