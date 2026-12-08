# Xác minh UNIHUB V1.1.1

Ngày: 08/12/2026. Kiểm tra tại môi trường xây dựng; chưa triển khai GitHub/Vercel và chưa nghiệm thu với hệ thống trường thật.

| Kiểm tra | Kết quả |
| --- | --- |
| TypeScript — `npm run typecheck` | PASS |
| Dữ liệu, bảo mật và migration — `npm test` | 15/15 PASS |
| Production — `npm run build` | PASS, Next.js 16.5.1, Node.js 24 |
| Trình duyệt trên production server — `npm run test:e2e` | 9 luồng hồi quy PASS; luồng host mới PASS sau bổ sung accessible label cho select |
| Render desktop/mobile | Đã xem màn hình danh sách đơn vị và form cấu hình nguồn; kiểm tra viewport 390px, theme, menu và modal |
| Dependency — `npm audit --omit=dev` | 0 high/critical; 5 moderate trong chuỗi phụ thuộc ExcelJS |
| Nguồn thật / Supabase cloud / SMTP | Chưa kiểm chứng vì chưa có cấu hình, tài khoản hoặc kết nối được cấp |

## 15 kiểm tra dữ liệu và bảo mật

- 7 kiểm tra nền tảng: ánh xạ Khoa/Khóa; tìm kiếm không dấu và lọc; ghép họ tên, giữ mã có số 0 và cột mở rộng; chặn mã trùng/thiếu tên/ánh xạ trùng; thống kê thiếu thông tin; xuất đủ dữ liệu, giữ chuỗi công thức thành text; chặn header trùng, công thức chưa có kết quả và file quá giới hạn.
- 3 kiểm tra chạy migration SQL thực tế bằng PostgreSQL WASM (PGlite): RLS phân tách đơn vị, không tự nâng quyền hoặc đọc trực tiếp nguồn; RPC lưu nguồn chính nguyên tử và từ chối nguồn thuộc đơn vị khác; migration host 002 chạy lại được và chặn truy cập trực tiếp bảng host.
- 5 kiểm tra bảo mật/adapter: cấu hình URL/host; mã hóa AES-GCM và ràng buộc đơn vị/nguồn; Origin/allowlist/địa chỉ riêng; SQL identifier và tham số; REST HTTP phân trang có/không có tổng, mã lặp, vượt giới hạn và lỗi xác thực.

## 10 kiểm tra trình duyệt

- 5 luồng nền tảng trong workspace demo: tra cứu/hồ sơ/chọn cột/xuất và lịch sử; nhập Excel có tên tách và mã 0 đầu; chặn dữ liệu lỗi; menu/modal/theme mobile; trang chính và file mẫu.
- 3 luồng dữ liệu trực tiếp bằng dịch vụ hợp đồng Supabase thử nghiệm cục bộ: đăng nhập với cookie HttpOnly; cấu hình nguồn và giữ secret phía server; lấy REST thật qua HTTP và đọc lại Excel; đổi đơn vị không lẫn dữ liệu/lịch sử; cấu hình giữ sau đăng xuất; viewer/anonymous bị chặn theo quyền; request khác Origin bị chặn.
- 1 luồng quản trị: tạo đơn vị, thêm thành viên có sẵn, tắt module và chặn đường dẫn module đó.

- 1 luồng host mới: quản trị tổng thêm hostname database trên giao diện, tải lại vẫn còn, trường khác không có host đó, quản trị đơn vị không được sửa, thu hồi host; viewport 390px không tràn ngang. Đã xem ảnh render desktop/mobile.

Trình duyệt: Chromium 143 headless qua Playwright 1.65.2. Môi trường này dùng `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/tmp/chromium`; máy khác có thể cài Chromium bằng Playwright theo README. File xuất được đọc lại để kiểm tra nội dung. Dịch vụ Auth/metadata thử nghiệm là fixture cục bộ, không thay thế nghiệm thu Supabase cloud. RLS được kiểm tra riêng trên SQL thực tế như trên.

## Phạm vi chưa kiểm chứng

- Supabase cloud Auth, SMTP/invite/reset email và migration trên dự án Supabase của Boss.
- API eOffice/EPU/DNTU thật; các máy chủ PostgreSQL, SQL Server, MySQL thật và đường mạng từ Vercel. Adapter SQL đã kiểm tra dựng lệnh và ràng buộc, chưa có máy chủ thật để nghiệm thu kết nối.
- Safari/iOS riêng, benchmark 20.000 hồ sơ và tải đồng thời trên production.

## Giới hạn phiên bản

- Backend đọc các trang nguồn để tạo snapshot tối đa 20.000 hồ sơ; dashboard/bảng lọc trong snapshot. Không cung cấp UI truy vấn từng trang cho dữ liệu không giới hạn. Nguồn quá giới hạn hoặc không nhất quán trả lỗi thay vì coi dữ liệu thiếu là toàn bộ.
- Supabase lưu cấu hình, quyền và audit; không mặc định sao chép dữ liệu sinh viên. Excel nhập và lịch sử 10 file tải gần nhất ở RAM trong phiên; xuất file cần tab đang mở, chưa có job nền/storage bền vững.
- REST sử dụng credential tĩnh; không tự đăng nhập trang HTML, scraping eOffice hoặc refresh OAuth. URL login không phải endpoint dữ liệu.
- SQL cần tài khoản chỉ đọc và view một dòng/sinh viên. Tài khoản eOffice không có quyền không tự có quyền database; cần thông tin truy cập được đơn vị cấp riêng.
- Phân hệ ngoài Sinh viên, báo cáo tùy chỉnh, lưu mẫu dài hạn, dữ liệu một–nhiều và quyền theo lớp/cột giữ ở roadmap.
- Source ZIP chỉ chứa cấu hình mẫu rỗng và tài khoản fixture hư cấu cho kiểm thử; không chứa credential trường thật.

## Dependency review

5 cảnh báo moderate còn lại thuộc chuỗi Node archiver/archiver-utils/zip-stream/glob của ExcelJS, tương tự baseline. Ứng dụng dùng bundle trình duyệt ExcelJS để xử lý file; không ép nâng phụ thuộc khác major khi chưa kiểm chứng tương thích. Không có cảnh báo high/critical tại lần kiểm tra này.

## Kiểm tra HTTP chính sách host mới

`npm run test:http` PASS trên production Next với fixture Supabase cục bộ: cookie login; anonymous/viewer/manager không tự cấp host; scope theo trường; nguồn REST đọc được 27 hồ sơ; thu hồi host khiến kiểm tra nguồn bị chặn ngay; cấp lại trên app đọc được; hostname database được lưu mà không dùng env host. SQL migration và RLS vẫn kiểm tra riêng bằng PGlite. Đây không phải kết nối Supabase cloud hoặc database trường thật.

V1.1.1 vẫn cần migration 002 trước khi dùng. Không có bước tự chuyển host từ env cũ: quản trị tổng thêm host được cấp trong app. Khi thu hồi, snapshot đã tải trong phiên và request đang chạy không bị hủy.
