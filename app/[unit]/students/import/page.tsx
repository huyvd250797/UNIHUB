"use client";
import { useState, useRef } from "react";
import { useRouter } from "@/components/unit-link";
import {
  Upload,
  FileSpreadsheet,
  Download,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  LoaderCircle,
  Info,
  X,
} from "lucide-react";
import { PageHeading, Badge, Modal } from "@/components/ui";
import { useWorkspace } from "@/components/workspace-provider";
import {
  fields,
  autoMap,
  validateImport,
  type Mapping,
  type SheetData,
  type FieldKey,
} from "@/lib/student";
import { readWorkbook, downloadTemplate } from "@/lib/excel";
export default function ImportPage() {
  const { replaceData, source, toast } = useWorkspace();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [sheets, setSheets] = useState<SheetData[]>([]);
  const [sheetIndex, setSheetIndex] = useState(0);
  const [mapping, setMapping] = useState<Mapping>({});
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [drag, setDrag] = useState(false);
  const sheet = sheets[sheetIndex];
  const result = sheet ? validateImport(sheet, mapping) : null;
  const handleFile = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    setError("");
    setSheets([]);
    try {
      if (!/\.xlsx$/i.test(file.name))
        throw new Error(
          "Bản đầu hỗ trợ file .xlsx. Hãy lưu file .xls hoặc .csv thành .xlsx trước khi nhập.",
        );
      if (file.size > 10 * 1024 * 1024)
        throw new Error(
          "File vượt quá 10 MB. Hãy chia nhỏ file trước khi nhập.",
        );
      const data = await readWorkbook(await file.arrayBuffer());
      setName(file.name);
      setSheets(data);
      setSheetIndex(0);
      setMapping(autoMap(data[0].headers));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không đọc được file.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };
  const template = async () => {
    try {
      setBusy(true);
      await downloadTemplate();
      toast("Đã tạo file Excel mẫu.");
    } catch {
      setError("Không tạo được file mẫu. Hãy thử lại.");
    } finally {
      setBusy(false);
    }
  };
  const commit = () => {
    if (!result || result.errors.length || !result.students.length) return;
    replaceData(result.students, name);
    toast(`Đã nhập ${result.students.length} sinh viên từ ${name}.`);
    setConfirm(false);
    router.push("/students/search");
  };
  return (
    <>
      <PageHeading
        eyebrow="PHÂN HỆ / SINH VIÊN / NHẬP DỮ LIỆU"
        title="Đưa dữ liệu vào workspace"
        description="Từ file Excel đến danh sách có thể tìm kiếm, thống kê và xuất báo cáo."
        actions={
          <button className="button" disabled={busy} onClick={template}>
            <Download size={17} />
            Tải file mẫu
          </button>
        }
      />
      <div className="steps">
        <div className="active">
          <span>1</span>Chọn file Excel
        </div>
        <i />
        <div className={sheet ? "active" : ""}>
          <span>2</span>Ánh xạ & kiểm tra
        </div>
        <i />
        <div>
          <span>3</span>Nhập vào phiên
        </div>
      </div>
      <div className="notice">
        <Info size={18} />
        <span>
          File được xử lý ngay trong trình duyệt, không gửi lên máy chủ. Dữ liệu
          sẽ mất khi tải lại hoặc đóng trang; hãy giữ file gốc và xuất kết quả
          trước khi rời đi.
        </span>
      </div>
      {error && (
        <div className="error-banner" role="alert">
          <AlertCircle size={19} />
          <span>{error}</span>
        </div>
      )}
      <section
        className={`upload-zone panel ${drag ? "drag" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          if (!busy) void handleFile(e.dataTransfer.files[0]);
        }}
      >
        <span className="upload-icon">
          {busy ? (
            <LoaderCircle className="spin" size={32} />
          ) : (
            <Upload size={32} />
          )}
        </span>
        <h2>
          {busy
            ? "Đang đọc dữ liệu..."
            : sheet
              ? name
              : "Kéo thả file Excel vào đây"}
        </h2>
        <p>
          {sheet
            ? `${sheet.rows.length.toLocaleString("vi-VN")} dòng · ${sheet.headers.length} cột · ${sheets.length} sheet có dữ liệu`
            : "Hoặc chọn file từ thiết bị để bắt đầu nhập dữ liệu"}
        </p>
        <button
          className="button primary"
          disabled={busy}
          onClick={() => input.current?.click()}
        >
          <FileSpreadsheet size={17} />
          {sheet ? "Chọn file khác" : "Chọn file Excel"}
        </button>
        <input
          ref={input}
          type="file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          hidden
          onChange={(e) => void handleFile(e.target.files?.[0])}
        />
        <small>
          .XLSX · Tối đa 10 MB, 20.000 dòng/sheet, 150 cột · Dòng 1 là tiêu đề
        </small>
      </section>
      {sheet && (
        <>
          <section className="panel mapping-panel">
            <div className="panel-heading">
              <div>
                <h2>Ánh xạ trường thông tin</h2>
                <p>
                  Cột không ánh xạ vẫn được giữ dưới dạng thông tin mở rộng.
                </p>
              </div>
              <label className="sheet-selector">
                Sheet
                <select
                  value={sheetIndex}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    setSheetIndex(n);
                    setMapping(autoMap(sheets[n].headers));
                  }}
                >
                  {sheets.map((s, i) => (
                    <option key={s.name} value={i}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="mapping-grid">
              {fields.map((f) => (
                <label className="field" key={f.key}>
                  <span>
                    {f.label}
                    {f.key === "code" && <b className="required"> *</b>}
                  </span>
                  <select
                    aria-label={`Ánh xạ ${f.label}`}
                    value={mapping[f.key] ?? ""}
                    onChange={(e) =>
                      setMapping({
                        ...mapping,
                        [f.key]:
                          e.target.value === ""
                            ? undefined
                            : Number(e.target.value),
                      })
                    }
                  >
                    <option value="">— Không ánh xạ —</option>
                    {sheet.headers.map((h, i) => (
                      <option key={i} value={i}>
                        {h}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <p className="panel-note">
              Bắt buộc có Mã sinh viên và Họ tên; hoặc ghép Họ đệm + Tên. Mã
              sinh viên được giữ dạng chuỗi. Loại địa chỉ không có trong file sẽ
              để trống.
            </p>
          </section>
          <section className="panel import-preview">
            <div className="panel-heading">
              <div>
                <h2>Xem trước dữ liệu nguồn</h2>
                <p>5 dòng đầu tiên của sheet đã chọn</p>
              </div>
              <Badge tone={result?.errors.length ? "amber" : "green"}>
                {result?.errors.length
                  ? `${result.errors.length} lỗi cần sửa`
                  : "Dữ liệu hợp lệ"}
              </Badge>
            </div>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    {sheet.headers.map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sheet.rows.slice(0, 5).map((row, i) => (
                    <tr key={i}>
                      {sheet.headers.map((h, j) => (
                        <td key={h}>{row[j] || "—"}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          {!!result?.errors.length && (
            <div className="error-banner error-details" role="alert">
              <AlertCircle size={20} />
              <div>
                <strong>Chưa thể nhập dữ liệu</strong>
                <p>
                  Điều chỉnh ánh xạ hoặc sửa file gốc, sau đó chọn lại file.
                  Chưa có dòng nào được nhập.
                </p>
                <ul>
                  {result.errors.slice(0, 12).map((e, i) => (
                    <li key={i}>{e}</li>
                  ))}
                </ul>
                {result.errors.length > 12 && (
                  <p>Và {result.errors.length - 12} lỗi khác.</p>
                )}
              </div>
            </div>
          )}
          <div className="form-actions">
            <span className="muted">
              Nhập sẽ thay thế nguồn trong phiên và xóa lựa chọn/lịch sử xuất
              hiện tại.
            </span>
            <div>
              <button
                className="button"
                onClick={() => {
                  setSheets([]);
                  setMapping({});
                  setError("");
                }}
              >
                Hủy
              </button>
              <button
                className="button primary"
                disabled={
                  !result?.students.length || !!result.errors.length || busy
                }
                onClick={() => setConfirm(true)}
              >
                <CheckCircle2 size={17} />
                Nhập {result?.students.length.toLocaleString("vi-VN") || 0} sinh
                viên
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </>
      )}
      {confirm && (
        <Modal
          title="Thay thế dữ liệu trong phiên?"
          description={`${name} · ${result?.students.length} sinh viên hợp lệ`}
          onClose={() => setConfirm(false)}
        >
          <div className="modal-body">
            <p>
              Nguồn hiện tại: <strong>{source.name}</strong>.
            </p>
            <p>
              Thao tác này thay thế danh sách đang dùng và xóa bộ lọc, lựa chọn,
              lịch sử xuất trong phiên. Giữ file nguồn để nhập lại khi cần.
            </p>
          </div>
          <div className="modal-footer">
            <button className="button" onClick={() => setConfirm(false)}>
              Hủy
            </button>
            <button className="button primary" onClick={commit}>
              Xác nhận nhập
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
