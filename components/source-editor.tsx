"use client";
import { useState } from "react";
import { WebsiteEditor } from "./website-editor";
import { sourceConfigSchema } from "@/lib/portal";
import { Modal, Toggle, Badge } from "./ui";
import {
  defaultSource,
  type SourceInput,
  type SourcePublic,
  sourceSchema,
} from "@/lib/portal";
import { fields } from "@/lib/student";
import { api } from "@/lib/client-api";
export function SourceEditor({
  institutionId,
  initial,
  demo = false,
  onClose,
  onSaved,
}: {
  institutionId: string;
  initial?: SourcePublic;
  demo?: boolean;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [form, setForm] = useState<SourceInput>(() =>
    initial
      ? {
          name: initial.name,
          kind: initial.kind,
          enabled: initial.enabled,
          is_primary: initial.is_primary,
          config: sourceConfigSchema.parse(initial.config),
          secret: {},
        }
      : {
          ...defaultSource(),
          kind: "website",
          config: { ...defaultSource().config, mapping: {} },
        },
  );
  const [extraText, setExtraText] = useState(
    initial?.config.extraColumns.join(", ") || "",
  );
  const [tab, setTab] = useState("Kết nối");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const config = form.config;
  const setConfig = (key: string, value: unknown) =>
    setForm({ ...form, config: { ...config, [key]: value } });
  const setSecret = (key: string, value: string) =>
    setForm({ ...form, secret: { ...form.secret, [key]: value } });
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const data = sourceSchema.safeParse({
      ...form,
      config: {
        ...form.config,
        extraColumns: extraText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      },
    });
    if (!data.success) {
      setError(
        data.error.issues
          .map((i) => `${i.path.join(".")}: ${i.message}`)
          .slice(0, 4)
          .join("; "),
      );
      return;
    }
    setBusy(true);
    try {
      await api(
        `/api/institutions/${institutionId}/sources${initial ? `/${initial.id}` : ""}`,
        { method: initial ? "PATCH" : "POST", body: JSON.stringify(data.data) },
      );
      await onSaved();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không lưu được nguồn.");
    } finally {
      setBusy(false);
    }
  };
  if (form.kind === "website")
    return (
      <WebsiteEditor
        form={form}
        setForm={setForm}
        initial={initial}
        institutionId={institutionId}
        demo={demo}
        onClose={onClose}
        onSaved={onSaved}
      />
    );
  return (
    <Modal
      title={initial ? "Chỉnh sửa nguồn dữ liệu" : "Thêm nguồn dữ liệu"}
      description="Nguồn chỉ thuộc đơn vị đang mở. Thông tin xác thực không được trả lại trình duyệt."
      onClose={onClose}
      wide
    >
      <form onSubmit={save} className="modal-form">
        <div className="modal-body source-editor-body">
          {demo && (
            <div className="notice">
              Đây là giao diện minh họa. Đăng nhập quản trị ở workspace thật để
              lưu cấu hình.
            </div>
          )}
          <div className="tabs">
            {["Kết nối", "Ánh xạ dữ liệu"].map((t) => (
              <button
                type="button"
                key={t}
                className={t === tab ? "active" : ""}
                onClick={() => setTab(t)}
              >
                {t}
              </button>
            ))}
          </div>
          {tab === "Kết nối" ? (
            <>
              <div className="editor-grid">
                <label className="field">
                  <span>Tên nguồn *</span>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </label>
                <label className="field">
                  <span>Loại nguồn</span>
                  <select
                    aria-label="Loại nguồn"
                    value={form.kind}
                    onChange={(e) => {
                      const kind = e.target.value as SourceInput["kind"];
                      setForm({
                        ...form,
                        kind,
                        secret: {},
                        config: {
                          ...config,
                          ...(kind === "website" ? { mapping: {} } : {}),
                          port:
                            kind === "mssql"
                              ? 1433
                              : kind === "mysql"
                                ? 3306
                                : 5432,
                          schema: kind === "mssql" ? "dbo" : "public",
                        },
                      });
                    }}
                  >
                    <option value="website">Website · eOffice EPU</option>
                    <option value="api">REST API · JSON</option>
                    <option value="mssql">SQL Server</option>
                    <option value="postgres">PostgreSQL</option>
                    <option value="mysql">MySQL</option>
                  </select>
                </label>
                {form.kind === "api" ? (
                  <>
                    <label className="field full-width">
                      <span>Base URL *</span>
                      <input
                        type="url"
                        placeholder="https://api.truong.edu.vn"
                        value={config.baseUrl}
                        onChange={(e) => setConfig("baseUrl", e.target.value)}
                      />
                    </label>
                    <label className="field full-width">
                      <span>Endpoint danh sách</span>
                      <input
                        value={config.endpoint}
                        onChange={(e) => setConfig("endpoint", e.target.value)}
                        placeholder="/students"
                      />
                    </label>
                    <label className="field">
                      <span>Đường dẫn mảng JSON</span>
                      <input
                        value={config.itemsPath}
                        onChange={(e) => setConfig("itemsPath", e.target.value)}
                        placeholder="data.items"
                      />
                      <small>Để trống nếu phản hồi là mảng ở cấp gốc.</small>
                    </label>
                    <label className="field">
                      <span>Đường dẫn tổng bản ghi</span>
                      <input
                        value={config.totalPath}
                        onChange={(e) => setConfig("totalPath", e.target.value)}
                        placeholder="total"
                      />
                    </label>
                    <label className="field">
                      <span>Kiểu phân trang</span>
                      <select
                        aria-label="Kiểu phân trang"
                        value={config.pagination}
                        onChange={(e) =>
                          setConfig("pagination", e.target.value)
                        }
                      >
                        <option value="page">Số trang</option>
                        <option value="offset">Offset</option>
                        <option value="none">
                          Không phân trang · trả đủ danh sách
                        </option>
                      </select>
                    </label>
                    <label className="field">
                      <span>Số dòng mỗi trang</span>
                      <input
                        type="number"
                        min={1}
                        max={1000}
                        value={config.pageSize}
                        onChange={(e) =>
                          setConfig("pageSize", Number(e.target.value))
                        }
                      />
                    </label>
                    {config.pagination !== "none" && (
                      <>
                        <label className="field">
                          <span>Tên tham số trang/offset</span>
                          <input
                            value={config.pageParam}
                            onChange={(e) =>
                              setConfig("pageParam", e.target.value)
                            }
                          />
                        </label>
                        <label className="field">
                          <span>Tên tham số giới hạn</span>
                          <input
                            value={config.limitParam}
                            onChange={(e) =>
                              setConfig("limitParam", e.target.value)
                            }
                          />
                        </label>
                        {config.pagination === "page" && (
                          <label className="field">
                            <span>Trang bắt đầu</span>
                            <select
                              aria-label="Trang bắt đầu"
                              value={config.firstPage}
                              onChange={(e) =>
                                setConfig("firstPage", Number(e.target.value))
                              }
                            >
                              <option value={1}>1</option>
                              <option value={0}>0</option>
                            </select>
                          </label>
                        )}
                      </>
                    )}
                    <label className="field">
                      <span>Xác thực API</span>
                      <select
                        aria-label="Xác thực API"
                        value={config.authType}
                        onChange={(e) => setConfig("authType", e.target.value)}
                      >
                        <option value="none">Không xác thực</option>
                        <option value="bearer">Bearer token</option>
                        <option value="api-key">API key trong header</option>
                        <option value="basic">Basic authentication</option>
                      </select>
                    </label>
                    {config.authType === "api-key" && (
                      <label className="field">
                        <span>Tên header API key</span>
                        <input
                          value={config.apiKeyHeader}
                          onChange={(e) =>
                            setConfig("apiKeyHeader", e.target.value)
                          }
                        />
                      </label>
                    )}
                    {["bearer", "api-key"].includes(config.authType) && (
                      <label className="field full-width">
                        <span>Token / API key</span>
                        <input
                          type="password"
                          autoComplete="new-password"
                          value={form.secret?.token || ""}
                          placeholder={
                            initial?.has_secret
                              ? "Để trống để giữ thông tin đã lưu"
                              : ""
                          }
                          onChange={(e) => setSecret("token", e.target.value)}
                        />
                      </label>
                    )}
                  </>
                ) : (
                  <>
                    <label className="field">
                      <span>Host *</span>
                      <input
                        value={config.host}
                        onChange={(e) => setConfig("host", e.target.value)}
                        placeholder="db.truong.edu.vn"
                      />
                    </label>
                    <label className="field">
                      <span>Port</span>
                      <input
                        type="number"
                        min={1}
                        max={65535}
                        value={config.port}
                        onChange={(e) =>
                          setConfig("port", Number(e.target.value))
                        }
                      />
                    </label>
                    <label className="field">
                      <span>Tên database *</span>
                      <input
                        value={config.database}
                        onChange={(e) => setConfig("database", e.target.value)}
                      />
                    </label>
                    {form.kind !== "mysql" && (
                      <label className="field">
                        <span>Schema</span>
                        <input
                          value={config.schema}
                          onChange={(e) => setConfig("schema", e.target.value)}
                        />
                      </label>
                    )}
                    <label className="field">
                      <span>View báo cáo chỉ đọc *</span>
                      <input
                        value={config.view}
                        onChange={(e) => setConfig("view", e.target.value)}
                      />
                    </label>
                  </>
                )}
                {(form.kind !== "api" || config.authType === "basic") && (
                  <>
                    <label className="field">
                      <span>Tên đăng nhập nguồn</span>
                      <input
                        autoComplete="off"
                        value={form.secret?.username || ""}
                        placeholder={
                          initial?.has_secret ? "Để trống để giữ tài khoản" : ""
                        }
                        onChange={(e) => setSecret("username", e.target.value)}
                      />
                    </label>
                    <label className="field">
                      <span>Mật khẩu nguồn</span>
                      <input
                        type="password"
                        autoComplete="new-password"
                        value={form.secret?.password || ""}
                        placeholder={
                          initial?.has_secret ? "Để trống để giữ mật khẩu" : ""
                        }
                        onChange={(e) => setSecret("password", e.target.value)}
                      />
                    </label>
                  </>
                )}
              </div>
              {form.kind !== "api" && (
                <Toggle
                  label="Kết nối TLS"
                  description="Kiểm tra chứng chỉ máy chủ; không bỏ qua chứng chỉ không hợp lệ."
                  checked={config.tls}
                  onChange={(v) => setConfig("tls", v)}
                />
              )}
              <Toggle
                label="Bật nguồn dữ liệu"
                checked={form.enabled}
                onChange={(v) => setForm({ ...form, enabled: v })}
              />
              <Toggle
                label="Dùng làm nguồn chính của Sinh viên"
                checked={form.is_primary}
                onChange={(v) => setForm({ ...form, is_primary: v })}
                description="Mỗi đơn vị có một nguồn chính. Đổi nguồn không ảnh hưởng đơn vị khác."
              />
              {initial?.has_secret && (
                <Badge tone="green">Đã có thông tin xác thực được mã hóa</Badge>
              )}
            </>
          ) : (
            <>
              <div className="notice">
                Nhập tên cột nguồn hoặc đường dẫn JSON tương ứng. Bắt buộc mã
                sinh viên và họ tên, hoặc họ đệm + tên. Không nhập câu SQL.
              </div>
              <div className="mapping-grid">
                {fields.map((f) => (
                  <label className="field" key={f.key}>
                    <span>
                      {f.label}
                      {f.key === "code" ? " *" : ""}
                    </span>
                    <input
                      value={config.mapping[f.key] || ""}
                      placeholder={f.key}
                      onChange={(e) => {
                        const next = { ...config.mapping };
                        if (e.target.value.trim()) next[f.key] = e.target.value;
                        else delete next[f.key];
                        setConfig("mapping", next);
                      }}
                    />
                  </label>
                ))}
              </div>
              <label className="field extra-columns-field">
                <span>Các cột mở rộng (phân cách bằng dấu phẩy)</span>
                <textarea
                  value={extraText}
                  onChange={(e) => setExtraText(e.target.value)}
                  placeholder="major_name, nationality"
                />
              </label>
            </>
          )}
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
        </div>
        <div className="modal-footer">
          <button type="button" className="button" onClick={onClose}>
            Hủy
          </button>
          <button className="button primary" disabled={busy || demo}>
            {busy ? "Đang lưu…" : "Lưu cấu hình"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
