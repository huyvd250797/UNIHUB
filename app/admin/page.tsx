"use client";
import { useState } from "react";
import Link from "next/link";
import { Plus, Building2, Settings2, Send } from "lucide-react";
import { usePortal } from "@/components/portal-provider";
import { PageHeading, Badge, Empty } from "@/components/ui";
import { InstitutionEditor } from "@/components/institution-editor";
import { type Institution } from "@/lib/portal";
import { api } from "@/lib/client-api";
export default function Admin() {
  const { context, loading } = usePortal();
  const [editor, setEditor] = useState<Institution | null | undefined>(
    undefined,
  );
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  if (loading) return <Empty title="Đang kiểm tra quyền…" description="" />;
  if (!context.user)
    return (
      <Empty
        title="Cần đăng nhập quản trị"
        description="Đăng nhập để quản lý đơn vị, nguồn dữ liệu và quyền truy cập."
        action={
          <Link href="/login" className="button primary">
            Đăng nhập
          </Link>
        }
      />
    );
  const units = context.institutions.filter((u) => u.role !== "viewer");
  const invite = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      await api("/api/auth/invite", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      setMessage(
        "Đã gửi lời mời. Sau khi tài khoản tồn tại, cấp quyền trong Quản trị đơn vị → Thành viên.",
      );
      setEmail("");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Không gửi được lời mời.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <PageHeading
        eyebrow="UNIHUB / QUẢN TRỊ"
        title="Quản lý đơn vị"
        description="Cấu hình nhận diện, phân hệ và quyền khai thác cho từng trường."
        actions={
          context.user.global_admin ? (
            <button className="button primary" onClick={() => setEditor(null)}>
              <Plus size={17} />
              Thêm đơn vị
            </button>
          ) : undefined
        }
      />
      <div className="panel results-panel">
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Đơn vị</th>
                <th>Đường dẫn</th>
                <th>Trạng thái</th>
                <th>Phân hệ</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {units.map((u) => (
                <tr key={u.id}>
                  <td>
                    <strong>{u.code}</strong>
                    <p>{u.name}</p>
                  </td>
                  <td>/{u.slug}</td>
                  <td>
                    <Badge tone={u.active ? "green" : "neutral"}>
                      {u.active ? "Hoạt động" : "Tạm ngừng"}
                    </Badge>
                  </td>
                  <td>{u.student_module ? "Sinh viên" : "Chưa bật"}</td>
                  <td>
                    <div className="row-actions">
                      <button className="button" onClick={() => setEditor(u)}>
                        Chỉnh sửa
                      </button>
                      <Link className="button" href={`/${u.slug}/settings`}>
                        <Settings2 size={14} />
                        Quản trị
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!units.length && (
          <Empty
            title="Chưa có đơn vị được quản trị"
            description="Quản trị tổng thêm đơn vị và cấp quyền quản lý cho tài khoản."
          />
        )}
      </div>
      {context.user.global_admin && (
        <section className="panel invite-panel">
          <div>
            <span className="eyebrow">TÀI KHOẢN</span>
            <h2>Mời người dùng vào UNIHUB</h2>
            <p>
              Gửi liên kết thiết lập mật khẩu, sau đó cấp quyền theo từng đơn
              vị.
            </p>
          </div>
          <form onSubmit={invite}>
            <label className="field">
              <span>Email nhận lời mời</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@donvi.edu.vn"
              />
            </label>
            <button className="button primary" disabled={busy}>
              <Send size={16} />
              {busy ? "Đang gửi…" : "Gửi lời mời"}
            </button>
          </form>
          {message && <p role="status">{message}</p>}
        </section>
      )}
      {editor !== undefined && (
        <InstitutionEditor
          initial={editor || undefined}
          onClose={() => setEditor(undefined)}
        />
      )}
    </>
  );
}
