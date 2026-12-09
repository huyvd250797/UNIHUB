# Changelog

## V0.1.0 — eOffice Connection Proof

### Xây dựng
- Tạo lại UNIHUB theo hướng app riêng từ đầu.
- Next.js UI, theme Light/Dark/System, desktop/mobile, nguồn EPU, tài khoản eOffice.
- Worker Playwright/Chromium riêng: form đăng nhập gốc, giữ phiên trong RAM, chọn lớp, đọc bảng và địa chỉ bằng DOM.
- Xác nhận thay thế phiên có hành động rõ của người dùng; không tự chấp nhận.
- Kiểm chứng các trang tuần tự, bản ghi trùng, tổng số nguồn thay đổi, giới hạn và chi tiết lỗi.
- Biên bản JSON chỉ có counts và trạng thái đối chiếu.
- Proxy server, khóa nội bộ, cookie HttpOnly/SameSite, kiểm tra origin, giới hạn body/phiên/đăng nhập.
- Setup local, Docker targets web/worker, cấu hình Vercel frontend và tài liệu nghiệm thu.

### Giới hạn bàn giao
- Chưa nghiệm thu đăng nhập và toàn bộ luồng từ worker độc lập vào tài khoản EPU thật.
- Không có database/migration; không tích hợp source V1.x cũ.
- Không có dashboard thống kê nghiệp vụ/biểu đồ/Excel trong bản proof.
- Vercel chỉ chạy web/proxy; connector cần Node/Chromium chạy liên tục ở dịch vụ riêng.
- Mất phiên khi restart worker; một instance, không tự scale nhiều replica.
- Các bài test dùng nguồn localhost và dữ liệu giả, không phải API EPU thật.
