# V1.1.3 — Simplified Sources & Filter Discovery Fix

- Bỏ Host được phép khỏi UI/API và bỏ mọi truy vấn host-policy ở luồng nguồn; quản trị đơn vị nhập địa chỉ trực tiếp.
- Giữ kiểm tra tự động DNS/địa chỉ hệ thống, HTTPS cho nguồn công khai, redirect cùng origin. HTTP transport ghim DNS, giữ cookie và giải nén; không tự theo redirect.
- Sửa quét toàn HTML bằng phân tích AST cấu hình Kendo Grid và đúng data function được read tham chiếu; cột ánh xạ cùng bảng. Form/popup khác không bị gom vào bộ lọc.
- Tự chọn bảng duy nhất có cột mã/họ tên hoặc chỉ định gridId. Mơ hồ, biểu thức động, mapping trùng và vượt phạm vi trả hướng dẫn tiếng Việt, ghi trạng thái mapping_required/error thay vì còn Chưa kiểm tra.
- Giữ đầy đủ tối đa 128 bộ lọc đúng binding, không cắt 20 phần tử đầu. Mapping thủ công cũ giữ nguyên; filterMode manual hỗ trợ danh sách rỗng có chủ đích.
- Không đổi schema database; không cần migration mới. Giữ bảng/migration host cũ để tương thích rollback, app không sử dụng.
- Không xác nhận kết nối dữ liệu EPU thật; kiểm tra regression với portal cục bộ có nhiễu 45 trường popup và nhiều bảng.

# V1.1.2 — Website Sources & eOffice Student Connector

- Nguồn Website mặc định trong form thêm nguồn, địa chỉ gốc + username/password và đường dẫn màn hình Sinh viên tách riêng, bật/tắt và nguồn chính.
- Connector form MVC, hidden CSRF, cookie jar cùng origin, cơ chế PMTEncryptData dựa trên trang login EPU công khai; kiểm tra màn hình thật sau login, không coi 200 là thành công.
- Phiên mã hóa ở Supabase, ràng buộc đơn vị/nguồn; lease database ngăn đăng nhập đồng thời. Phiên hết hạn được làm mới có giới hạn; lỗi xác thực được giữ để không tự thử mật khẩu liên tục. Không tự thay thế phiên thiết bị khác, không vượt CAPTCHA/OTP/SSO.
- Nhận diện Kendo khai báo đơn giản hoặc profile request JSON do quản trị cấu hình; danh mục select/JSON GET; bộ lọc tại nguồn, phân trang server, xem hồ sơ và endpoint chi tiết tùy chọn.
- Xuất đủ kết quả theo bộ lọc đã áp dụng; giữ số 0 đầu, chọn cột; chặn thiếu dòng/lặp mã/tổng thay đổi/timeout. Dashboard Website chuyển hướng tới tra cứu thay vì đếm một trang là toàn bộ.
- Migration 003 là thay đổi mới duy nhất từ V1.1.1. API/database/Excel cũ được giữ.
- Trạng thái: source kiểm thử bằng fixture cục bộ; chưa nghiệm thu endpoint/bộ lọc/dữ liệu EPU sau đăng nhập vì chưa có hợp đồng request hoặc tài khoản. Không mô tả dữ liệu giả lập là dữ liệu EPU thật.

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
