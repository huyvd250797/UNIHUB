"use client";
import Link from "@/components/unit-link";
import { useState } from "react";
import { Download, History, FileSpreadsheet, Info, Search } from "lucide-react";
import { useWorkspace } from "@/components/workspace-provider";
import { PageHeading, Empty, Badge } from "@/components/ui";
import { fold } from "@/lib/student";
export default function HistoryPage() {
  const { history, canExport } = useWorkspace();
  const [query, setQuery] = useState("");
  const rows = history.filter((h) => fold(h.name).includes(fold(query)));
  const download = (blob: Blob, name: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  };
  return (
    <>
      <PageHeading
        eyebrow="PHÂN HỆ / SINH VIÊN / LỊCH SỬ XUẤT"
        title="Lịch sử xuất file"
        description="Xem và tải lại những file đã tạo trong phiên làm việc hiện tại."
        actions={
          <Link href="/students/export" className="button primary">
            <Download size={17} />
            Tạo file Excel
          </Link>
        }
      />
      <div className="notice">
        <Info size={18} />
        <span>
          Bản đầu giữ tối đa 10 file trong bộ nhớ trình duyệt. Lịch sử mất khi
          tải lại trang hoặc thay nguồn dữ liệu. Xuất chạy nền và lưu lịch sử
          dài hạn thuộc V1.5.0.
        </span>
      </div>
      <section className="panel results-panel">
        <div className="results-toolbar">
          <div className="search-input">
            <Search size={17} />
            <input
              aria-label="Tìm file đã xuất"
              placeholder="Tìm tên file..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <Badge>{history.length} file trong phiên</Badge>
        </div>
        {rows.length ? (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Tên file</th>
                  <th>Phạm vi</th>
                  <th>Số dòng / cột</th>
                  <th>Thời gian tạo</th>
                  <th>Trạng thái</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((h) => (
                  <tr key={h.id}>
                    <td>
                      <span className="file-name">
                        <FileSpreadsheet size={19} />
                        {h.name}
                      </span>
                    </td>
                    <td>{h.scope}</td>
                    <td>
                      {h.rows.toLocaleString("vi-VN")} / {h.columns}
                    </td>
                    <td>
                      {new Intl.DateTimeFormat("vi-VN", {
                        dateStyle: "short",
                        timeStyle: "short",
                        timeZone: "Asia/Ho_Chi_Minh",
                      }).format(new Date(h.created))}
                    </td>
                    <td>
                      <Badge tone="green">Hoàn tất</Badge>
                    </td>
                    <td>
                      <button
                        className="button"
                        disabled={!canExport}
                        onClick={() => download(h.blob, h.name)}
                      >
                        <Download size={15} />
                        Tải xuống
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty
            title={
              history.length
                ? "Không tìm thấy file"
                : "Chưa có file xuất trong phiên"
            }
            description="Tạo báo cáo Excel từ danh sách sinh viên; file sẽ xuất hiện tại đây sau khi hoàn tất."
            action={
              <Link className="button primary" href="/students/export">
                Xuất dữ liệu
              </Link>
            }
          />
        )}
      </section>
    </>
  );
}
