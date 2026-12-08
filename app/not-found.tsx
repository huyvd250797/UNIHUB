import Link from "next/link";
export default function NotFound() {
  return (
    <div className="empty panel">
      <h1>Không tìm thấy trang</h1>
      <p>Đường dẫn này không tồn tại trong workspace.</p>
      <Link className="button primary" href="/">
        Về trang chủ
      </Link>
    </div>
  );
}
