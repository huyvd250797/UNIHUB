"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  LockKeyhole,
  ArrowRight,
  LoaderCircle,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { usePortal } from "./portal-provider";
import { api } from "@/lib/client-api";
export function AuthForm({ type }: { type: "login" | "forgot" | "password" }) {
  const { context, refresh } = usePortal();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setError(new URLSearchParams(location.search).get("error") || "");
  }, []);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setMessage("");
    if (type === "password" && password !== confirm) {
      setError("Hai mật khẩu chưa khớp.");
      return;
    }
    setBusy(true);
    try {
      const result = await api(`/api/auth/${type}`, {
        method: "POST",
        body: JSON.stringify(
          type === "forgot"
            ? { email }
            : type === "password"
              ? { password }
              : { email, password },
        ),
      });
      if (type === "forgot") setMessage(result.message);
      else {
        await refresh();
        router.replace("/");
        router.refresh();
      }
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Không thực hiện được yêu cầu.",
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="auth-layout">
      <section className="auth-story">
        <span className="icon-tile large blue">
          <ShieldCheck size={30} />
        </span>
        <div className="eyebrow">UNIHUB · CONNECTED INSIGHTS</div>
        <h1>
          Dữ liệu đúng.
          <br />
          Đơn vị đúng.
          <br />
          <span>Quyền truy cập đúng.</span>
        </h1>
        <p>
          Một tài khoản, nhiều workspace. Kết nối dữ liệu và khai thác báo cáo
          trong phạm vi được cấp quyền.
        </p>
      </section>
      <section className="panel auth-card">
        <span className="icon-tile blue">
          <LockKeyhole size={24} />
        </span>
        <h2>
          {type === "login"
            ? "Đăng nhập UNIHUB"
            : type === "forgot"
              ? "Khôi phục mật khẩu"
              : "Đặt mật khẩu mới"}
        </h2>
        <p>
          {type === "login"
            ? "Sử dụng tài khoản được quản trị viên cấp."
            : type === "forgot"
              ? "Nhập email để nhận hướng dẫn khôi phục."
              : "Tối thiểu 12 ký tự; cần phiên đăng nhập hoặc liên kết khôi phục hợp lệ."}
        </p>
        {context.mode === "setup" && (
          <div className="notice">
            Dịch vụ tài khoản chưa được thiết lập. Quản trị viên cần hoàn tất
            cấu hình triển khai.
          </div>
        )}
        <form onSubmit={submit}>
          {type !== "password" && (
            <label className="field">
              <span>Email</span>
              <input
                autoComplete="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@donvi.edu.vn"
              />
            </label>
          )}
          {type !== "forgot" && (
            <label className="field">
              <span>Mật khẩu</span>
              <input
                autoComplete={
                  type === "password" ? "new-password" : "current-password"
                }
                type="password"
                required
                minLength={type === "password" ? 12 : 1}
                maxLength={200}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
          )}
          {type === "password" && (
            <label className="field">
              <span>Nhập lại mật khẩu</span>
              <input
                autoComplete="new-password"
                type="password"
                required
                minLength={12}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </label>
          )}
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          {message && (
            <p className="success-note" role="status">
              {message}
            </p>
          )}
          <button
            className="button primary"
            disabled={busy || context.mode === "setup"}
          >
            {busy ? (
              <LoaderCircle size={17} className="spin" />
            ) : (
              <ArrowRight size={17} />
            )}{" "}
            {type === "login"
              ? "Đăng nhập"
              : type === "forgot"
                ? "Gửi hướng dẫn"
                : "Lưu mật khẩu"}
          </button>
        </form>
        <div className="auth-links">
          <Link href="/">Trang chủ</Link>
          <Link href={type === "login" ? "/forgot-password" : "/login"}>
            {type === "login" ? "Quên mật khẩu?" : "Về đăng nhập"}
          </Link>
        </div>
      </section>
    </div>
  );
}
