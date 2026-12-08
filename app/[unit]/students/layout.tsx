"use client";
import Link from "@/components/unit-link";
import { useWorkspace } from "@/components/workspace-provider";
import { Empty } from "@/components/ui";
export default function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { unit } = useWorkspace();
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
  return children;
}
