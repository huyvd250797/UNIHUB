"use client";
import { usePathname } from "next/navigation";
import Link from "@/components/unit-link";
import { useWorkspace } from "@/components/workspace-provider";
import { Empty } from "@/components/ui";
export default function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { unit, source, dataLoading, dataError } = useWorkspace();
  const path = usePathname();
  if (unit && !unit.student_module)
    return (
      <Empty
        title="Phân hệ Sinh viên chưa được bật"
        description="Quản trị đơn vị có thể bật phân hệ trong phần cấu hình."
        action={
          <Link className="button" href={`/${unit.slug}`}>
            Về workspace
          </Link>
        }
      />
    );
  if (dataLoading) return <Empty title="Đang tải nguồn…" description="" />;
  if (
    source.kind === "website" &&
    !["/students/search", "/students/import", "/students/history"].some((p) =>
      path.endsWith(p),
    )
  )
    return (
      <Empty
        title="Nguồn Website tra cứu trực tiếp"
        description="Mở Tra cứu hồ sơ để gửi bộ lọc đến eOffice và xuất kết quả. Dashboard không tính số liệu từ một trang kết quả như toàn bộ sinh viên."
        action={
          <Link className="button primary" href="/students/search">
            Tra cứu tại nguồn
          </Link>
        }
      />
    );
  return children;
}
