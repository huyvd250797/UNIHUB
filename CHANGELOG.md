# V1.1.1 — In-App Connection Configuration

- Chuyển danh sách host API/database và cho phép mạng nội bộ vào giao diện từng trường; không cần đổi env hoặc redeploy khi thêm host.
- Host tách theo đơn vị và loại API/DB; chỉ quản trị tổng được thêm/thu hồi. Quản trị đơn vị được xem để cấu hình nguồn.
- Kết nối đọc chính/kiểm tra nguồn cùng dùng chính sách host lưu trong Supabase, mặc định chặn khi chưa cấp; bỏ dùng env host cũ.
- Migration 002 tạo bảng host chỉ server service-role truy cập. Các kết nối đã lưu được giữ, cần cấp lại host trên app sau nâng cấp.

# UNIHUB — Changelog

## V1.1.0 — Secure Access & Multi-Institution Live Data — 08/12/2026

- Đổi toàn bộ branding, metadata, package, icon, tài liệu và thư mục gốc thành UNIHUB.
- Thêm danh mục nhiều đơn vị, workspace theo slug, bộ chuyển đơn vị và phân hệ; nhận diện/logo/màu/trạng thái/bật Sinh viên riêng.
- Supabase SSR Auth, cookie HttpOnly, đăng nhập/đăng xuất/khôi phục mật khẩu/mời tài khoản; không có tài khoản mặc định hoặc bypass thật qua demo.
- Quản trị tổng, quản trị đơn vị, người khai thác; kiểm tra quyền xem/quản trị/xuất ở backend; RLS và bảng nguồn không cấp trực tiếp cho authenticated.
- Migration tăng dần cho profiles, institutions, memberships, sources và audit; lưu nguồn chính nguyên tử, mã hóa secret AES-GCM gắn với UUID đơn vị/nguồn.
- Cấu hình nhiều nguồn REST API/PostgreSQL/SQL Server/MySQL, mapping, thử kết nối/xem trước, trạng thái/thời điểm/lỗi riêng; host allowlist và chặn redirect API.
- Tra cứu/dashboard/hồ sơ dùng snapshot nguồn đầy đủ trong giới hạn 20.000 hồ sơ; không lấy dữ liệu demo thay lỗi nguồn thật. API có phân trang được đọc đủ, kiểm tra tổng/mã trùng.
- Xuất nguồn thật tái kiểm tra quyền và lấy dữ liệu tại backend; nhật ký đọc/yêu cầu xuất/cấu hình lưu lâu dài. Lịch sử file tải lại vẫn ở RAM phiên.
- Reset toàn bộ dữ liệu/bộ lọc/lựa chọn/lịch sử khi chuyển đơn vị hoặc tài khoản; giữ Excel nhập khi điều hướng trong cùng workspace cho đến khi thay nguồn.
- Giữ chức năng Excel, sắp xếp, chọn cột, PC/mobile và theme từ V1.0.0; nguồn demo EPU/DNTU tách đường dẫn và gắn nhãn minh họa.
- Bàn giao source ZIP + TXT migration, hướng dẫn Supabase/Vercel và kiểm tra. Boss tự push/deploy. Chưa dùng tài khoản hoặc nguồn thật EPU/DNTU.

## V1.0.0 — Dashboard & Student Foundation

Baseline do Boss cung cấp: dashboard, tra cứu, hồ sơ, nhập/xuất Excel, tùy chỉnh cột và giao diện responsive. Không có database hoặc tài khoản nên không có dữ liệu server cần chuyển đổi.
