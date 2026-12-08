"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="empty panel">
      <h1>Không thể hiển thị trang</h1>
      <p>
        Dữ liệu trong phiên chưa được gửi lên máy chủ. Hãy thử lại hoặc xuất dữ
        liệu trước khi tải lại trang.
      </p>
      <button className="button primary" onClick={reset}>
        Thử lại
      </button>
    </div>
  );
}
