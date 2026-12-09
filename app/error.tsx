"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="fatal">
      <h1>Không tải được màn hình</h1>
      <p>Thử tải lại. Không có thay đổi nào được gửi vào dữ liệu eOffice.</p>
      <button onClick={reset}>Thử lại</button>
    </main>
  );
}
