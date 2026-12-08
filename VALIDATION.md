# Xác minh UNIHUB V1.1.2 — Website Sources & eOffice Student Connector

Ngày 08/12/2026. Kiểm tra source tại môi trường xây dựng, không phải nghiệm thu production của EPU.

## Kết quả và bằng chứng

- `npm run typecheck`: PASS.
- `npm test`: 19/19 PASS. Gồm 7 kiểm tra dữ liệu/Excel, 5 kiểm tra bảo mật/SQL/REST, 4 kiểm tra migration/RLS bằng PostgreSQL WASM (PGlite) và 3 kiểm tra Website.
- `npm run build`: PASS, Next.js 16.5.1, React 19.3.1, Node 24.x.
- Trình duyệt: 10 luồng hồi quy PASS trong lần chạy toàn bộ; luồng Website mới PASS khi chạy lại sau chỉnh locator đóng modal (phân biệt nút Đóng header/footer). Tổng 11 luồng đã qua. Đã xem ảnh nguồn desktop và tra cứu mobile 390px, không tràn ngang toàn trang.
- `npm run test:http`: PASS kiểm tra Auth, phân quyền, host scope, thu hồi/cấp lại và REST tại production server thử nghiệm.
- Trình duyệt: Chromium 143 headless, Playwright theo lockfile. Dùng production Next + Supabase HTTP contract fixture tại 3120/3133 và demo tại 3100; kết quả chạy cuối ghi bên dưới.
- `npm audit --omit=dev`: 0 high/critical, 5 moderate thuộc chuỗi phụ thuộc ExcelJS như baseline. Không bỏ qua lỗi build/test để làm xanh báo cáo.

## Các kiểm tra Website

- Đường dẫn nội bộ từ chối URL khác domain, traversal, query/fragment và tham số bộ lọc trùng trường hệ thống.
- Nhận diện Kendo declarative transport.read; điều kiện từ control.val(); mapping cột, danh mục select; trường hợp không đủ thông tin giữ trạng thái cần ánh xạ. Không eval script website.
- HTTP portal MVC hư cấu kiểm tra hidden CSRF, password mã hóa theo cơ chế quan sát từ trang EPU công khai, cookie jar, tái dùng phiên, filter ở nguồn, phân trang/tổng, chi tiết JSON tùy chọn. Chặn redirect domain khác, HTML lỗi bị coi là JSON, phiên hết hạn và yêu cầu xác nhận phiên ở thiết bị khác.
- Migration 003 chạy lại được; giữ nguồn khác; không cho authenticated đọc/ghi kho cookie. Hàm lease cấp khóa theo nguồn, chặn yêu cầu thứ hai và đơn vị không khớp.

## Phân biệt fixture và EPU thật

Đã GET thành công trang login công khai `https://eoffice.epu.edu.vn/login.html` trong môi trường này. Quan sát form UserName/Password, __RequestVerificationToken, /Common/GetPrivateKey, script CryptoJS 3.1.2 PBKDF2-SHA1/AES-CBC và yêu cầu RequirePortalSessionConfirmation. Không thử username/password thật, không tự xác nhận thay phiên, không có dữ liệu sinh viên thật.

GET màn hình `/QLSV/HSSV_DanhSachHoSoSinhVien` chưa xác thực chuyển về login. Boss xác nhận chưa có thông tin request. Vì vậy chưa xác minh endpoint danh sách/danh mục/chi tiết, tham số bộ lọc, response, phân trang và mapping của EPU sau đăng nhập. Fixture tái hiện giao thức được hỗ trợ để kiểm tra code; không phải bản ghi hệ thống EPU. Không kết luận connector đã plug-and-play với EPU thật.

## Phạm vi cần nghiệm thu tiếp

- Supabase cloud Auth/SMTP/migration trên dự án Boss; Vercel production và đường mạng tới nguồn.
- Tài khoản eOffice được quyền đọc; cấu hình/profile sau đăng nhập; so sánh bộ lọc, tổng, phân trang, địa chỉ và file xuất với eOffice.
- Schema động nhiều endpoint, JavaScript tùy biến, danh mục phụ thuộc, bảng HTML thuần, SSO, OTP/CAPTCHA và browser automation chưa có adapter chuyên biệt.
- Database PG/MySQL/MSSQL thật, Safari/iOS và benchmark 20.000 dòng/tải đồng thời chưa có môi trường nghiệm thu.

## Giới hạn có chủ đích

- Website tìm kiếm server từng trang; dashboard không tính thống kê toàn trường từ trang hiện tại. API/database cũ vẫn snapshot tối đa 20.000 hồ sơ.
- Export Website lấy lại bộ lọc đã tìm, tối đa 20.000 dòng và vòng đọc khoảng 40 giây; đọc chi tiết từng hồ sơ có thể cần giảm phạm vi. Nếu tổng thay đổi/thiếu dòng/lặp mã/timeout thì không tạo file. Không có worker nền; tab cần mở.
- Hồ sơ dùng dữ liệu danh sách, hoặc endpoint JSON chi tiết khi quản trị khai báo. Chưa có endpoint thật thì để trống trường nguồn không trả; không tự suy đoán.
- Cache cookie mã hóa 15 phút, kiểm tra màn hình ở mỗi request. Có lease nguồn 120 giây nếu request chết; yêu cầu đồng thời nhận thông báo thử lại. Lỗi xác thực giữ needs_auth tới khi quản trị cập nhật nguồn hoặc Kết nối lại, tránh thử mật khẩu liên tục.
- Nhiều người dùng chung nguồn cùng mang quyền của tài khoản eOffice đã cấu hình; quyền UNIHUB theo đơn vị, chưa theo lớp/cột. Nên có tài khoản tích hợp chỉ đọc riêng.
- File/lịch sử tải và Excel nhập ở RAM; Supabase lưu cấu hình/quyền/nhật ký/session mã hóa, không lưu bản sao sinh viên lâu dài.
- ZIP không có secret hoặc cookie thật; tài khoản trong fixture là hư cấu và không được tạo ở production.
