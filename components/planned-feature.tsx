"use client";
import Link from "@/components/unit-link";
import {
  ArrowUpRight,
  CheckCircle2,
  Rocket,
  LayoutDashboard,
  Search,
} from "lucide-react";
import { PageHeading, Badge } from "./ui";
export function PlannedFeature({ type }: { type: "statistics" | "reports" }) {
  const stats = type === "statistics";
  return (
    <>
      <PageHeading
        eyebrow={`PHÂN HỆ / SINH VIÊN / ${stats ? "THỐNG KÊ" : "MẪU BÁO CÁO"}`}
        title={stats ? "Thống kê chuyên sâu" : "Báo cáo theo cách của bạn"}
        description={
          stats
            ? "Không gian phân tích linh hoạt sẽ được mở rộng trong phiên bản tiếp theo."
            : "Bộ lọc, cột dữ liệu và bố cục được lưu thành mẫu cá nhân."
        }
      />
      <section className="planned-panel panel">
        <span className="icon-tile purple large">
          <Rocket size={30} />
        </span>
        <Badge tone="blue">ROADMAP · {stats ? "V1.3.0" : "V1.4.0"}</Badge>
        <h2>
          {stats
            ? "Từ dữ liệu đến góc nhìn chuyên sâu"
            : "Thiết lập một lần. Sử dụng nhiều lần."}
        </h2>
        <p>
          {stats
            ? "V1.1.0 đã có dashboard cơ bản tính trực tiếp theo dữ liệu hiện tại. Công cụ tạo thống kê tùy chỉnh sẽ phát triển ở V1.3.0."
            : "V1.1.0 hỗ trợ tùy chọn cột và bộ lọc trong phiên. Lưu mẫu theo tài khoản và đồng bộ cấu hình sẽ phát triển ở V1.4.0."}
        </p>
        <ul>
          {(stats
            ? [
                "Nhóm theo khoa, khóa, lớp, địa phương hoặc trạng thái",
                "Chọn chỉ tiêu, dạng biểu đồ và xuất bảng tổng hợp",
                "Mở danh sách tương ứng từ từng nhóm thống kê",
              ]
            : [
                "Lưu điều kiện lọc và thứ tự cột theo từng báo cáo",
                "Lưu cấu hình thống kê và tùy chọn xuất Excel",
                "Áp dụng mẫu với dữ liệu hiện tại theo quyền tài khoản",
              ]
          ).map((t) => (
            <li key={t}>
              <CheckCircle2 size={18} />
              {t}
            </li>
          ))}
        </ul>
        <div className="planned-actions">
          <Link className="button" href="/students/search">
            <Search size={16} />
            Tra cứu dữ liệu
          </Link>
          <Link className="button primary" href="/students">
            <LayoutDashboard size={16} />
            Dashboard hiện tại
            <ArrowUpRight size={15} />
          </Link>
        </div>
      </section>
    </>
  );
}
