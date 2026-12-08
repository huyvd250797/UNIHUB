"use client";
import { use, useState } from "react";
import Link from "@/components/unit-link";
import {
  ArrowLeft,
  Download,
  UserRound,
  GraduationCap,
  MapPin,
  Phone,
  Database,
  Info,
  Copy,
} from "lucide-react";
import { useWorkspace } from "@/components/workspace-provider";
import { Badge, Empty } from "@/components/ui";
import { fields, type Student, type FieldKey } from "@/lib/student";
function Details({ s, keys }: { s: Student; keys: FieldKey[] }) {
  return (
    <dl className="details-grid">
      {keys.map((k) => (
        <div key={k}>
          <dt>{fields.find((f) => f.key === k)?.label}</dt>
          <dd>{s[k] || <span className="missing">Chưa cập nhật</span>}</dd>
        </div>
      ))}
    </dl>
  );
}
export default function Profile({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { students, source, toast } = useWorkspace();
  const student = students.find((s) => s.code === id);
  const [tab, setTab] = useState("Thông tin chung");
  if (!student)
    return (
      <Empty
        title="Không tìm thấy hồ sơ trong nguồn hiện tại"
        description="Dữ liệu nhập Excel chỉ tồn tại trong phiên. Nếu vừa tải lại trang, hãy nhập lại file gốc."
        action={
          <Link className="button primary" href="/students/import">
            Nhập dữ liệu
          </Link>
        }
      />
    );
  const s = student;
  return (
    <>
      <div className="profile-breadcrumb">
        <Link href="/students/search">
          <ArrowLeft size={16} />
          Quay lại danh sách
        </Link>
        <span>Sinh viên / Hồ sơ / {s.code}</span>
      </div>
      <section className="panel profile-header">
        <div className="profile-avatar">
          {s.fullName
            .split(" ")
            .slice(-2)
            .map((w) => w[0])
            .join("")}
        </div>
        <div className="profile-heading">
          <div className="eyebrow">HỒ SƠ SINH VIÊN</div>
          <h1>{s.fullName}</h1>
          <div className="profile-meta">
            <span>{s.code}</span>
            <button
              className="icon-button"
              aria-label="Sao chép mã sinh viên"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(s.code);
                  toast("Đã sao chép mã sinh viên.");
                } catch {
                  toast(
                    "Không sao chép được. Hãy chọn và sao chép mã trực tiếp.",
                  );
                }
              }}
            >
              <Copy size={14} />
            </button>
            <span className="muted">{s.className || "Chưa có lớp"}</span>
            {s.status && (
              <Badge tone={s.status === "Đang học" ? "green" : "neutral"}>
                {s.status}
              </Badge>
            )}
          </div>
        </div>
        <Link
          className="button primary"
          href={`/students/export?student=${encodeURIComponent(s.code)}`}
        >
          <Download size={17} />
          Xuất hồ sơ
        </Link>
      </section>
      <div className="tabs" role="tablist" aria-label="Nhóm thông tin hồ sơ">
        {["Thông tin chung", "Địa chỉ & liên hệ", "Thông tin mở rộng"].map(
          (t) => (
            <button
              role="tab"
              aria-selected={tab === t}
              aria-controls="profile-panel"
              id={`tab-${t === "Thông tin chung" ? "general" : t === "Địa chỉ & liên hệ" ? "contact" : "extra"}`}
              key={t}
              onClick={() => setTab(t)}
              className={tab === t ? "active" : ""}
            >
              {t}
            </button>
          ),
        )}
      </div>
      <div id="profile-panel" role="tabpanel" className="profile-content">
        {tab === "Thông tin chung" && (
          <>
            <div>
              <section className="panel profile-card">
                <h2>
                  <UserRound size={19} />
                  Thông tin cá nhân
                </h2>
                <Details
                  s={s}
                  keys={[
                    "code",
                    "fullName",
                    "lastName",
                    "firstName",
                    "birthDate",
                    "gender",
                  ]}
                />
              </section>
              <section className="panel profile-card">
                <h2>
                  <GraduationCap size={19} />
                  Thông tin đào tạo
                </h2>
                <Details
                  s={s}
                  keys={["faculty", "course", "className", "status"]}
                />
              </section>
            </div>
            <div>
              <section className="panel profile-card">
                <h2>
                  <MapPin size={19} />
                  Địa chỉ
                </h2>
                <Details
                  s={s}
                  keys={["addressType", "province", "ward", "address"]}
                />
              </section>
              <section className="panel profile-card">
                <h2>
                  <Database size={19} />
                  Nguồn hồ sơ
                </h2>
                <dl className="details-grid">
                  <div>
                    <dt>Nguồn dữ liệu</dt>
                    <dd>
                      {source.kind === "demo" ? (
                        <Badge tone="amber">Minh họa</Badge>
                      ) : (
                        source.name
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt>Đồng bộ hệ thống</dt>
                    <dd>
                      {source.kind === "live"
                        ? "Đã lấy dữ liệu nguồn"
                        : "Chưa kết nối"}
                    </dd>
                  </div>
                </dl>
              </section>
            </div>
          </>
        )}
        {tab === "Địa chỉ & liên hệ" && (
          <>
            <section className="panel profile-card">
              <h2>
                <MapPin size={19} />
                Địa chỉ từ nguồn dữ liệu
              </h2>
              <Details
                s={s}
                keys={["addressType", "province", "ward", "address"]}
              />
            </section>
            <section className="panel profile-card">
              <h2>
                <Phone size={19} />
                Thông tin liên hệ
              </h2>
              <Details s={s} keys={["email", "phone"]} />
            </section>
          </>
        )}
        {tab === "Thông tin mở rộng" && (
          <section className="panel profile-card full-width">
            <h2>
              <Database size={19} />
              Các trường mở rộng từ nguồn
            </h2>
            {Object.keys(s.extra).length ? (
              <dl className="details-grid">
                {Object.entries(s.extra).map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>
                      {v || <span className="missing">Chưa cập nhật</span>}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <Empty
                title="Chưa có trường mở rộng"
                description="Các cột không ánh xạ khi nhập Excel được giữ tại đây và có thể chọn để xuất."
              />
            )}
          </section>
        )}
      </div>
      <div className="notice">
        <Info size={18} />
        <span>
          Hồ sơ chỉ đọc theo dữ liệu nguồn. Thông tin chưa có được để trống;
          không tự suy đoán hoặc cập nhật ngược hệ thống trường.
        </span>
      </div>
    </>
  );
}
