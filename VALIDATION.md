# Xác minh UNIHUB V1.1.3 — Simplified Sources & Filter Discovery Fix

Ngày 08/12/2026. Source nâng từ ZIP V1.1.2 Boss gửi, kiểm tra tại môi trường xây dựng; chưa deploy vào Vercel/Supabase của Boss.

## Kết quả

- Production build `npm run build`: PASS, Next.js 16.5.1/React 19.3.1/Node 24.x. Route `/api/institutions/[id]/hosts` không còn trong báo cáo build.
- TypeScript: PASS (typecheck và production build).
- `npm test`: 28/28 PASS.
- Playwright production server: 12/12 PASS; sau chỉnh nhãn nguồn Website, hai luồng Website được chạy lại và đều PASS. Có kiểm tra nguồn Website, trạng thái mơ hồ và khôi phục bằng gridId; các luồng Auth/RBAC, REST, Excel, theme và mobile cũ được chạy lại.
- `npm run test:http`: PASS. Fixture Supabase không có bảng host-policy; lưu/test nguồn REST và lấy 27 hồ sơ vẫn thành công, nguồn theo quyền đơn vị, `/hosts` trả 404.
- `npm audit --omit=dev`: 0 high/critical, 5 moderate kế thừa chuỗi phụ thuộc ExcelJS.
- ZIP kiểm tra cấu trúc, version/lockfile và CRC trước bàn giao. Không cần migration mới; 001/002/003 giữ nguyên so với ZIP nguồn.

## 28 kiểm tra dữ liệu/bảo mật

7 kiểm tra nền tảng dữ liệu/Excel; 7 kiểm tra nhận diện màn hình; 4 kiểm tra migration/RLS PostgreSQL WASM; 5 kiểm tra bảo mật/REST/SQL; 2 kiểm tra HTTP transport; 3 kiểm tra Website MVC.

Các hồi quy mới:

- Trang có 45 control popup không liên quan chỉ nhận đúng 2 bộ lọc gắn với request bảng sinh viên.
- Bảng có 32 bộ lọc thật giữ đủ, không bị giới hạn 20 hoặc bị cắt âm thầm.
- Nhiều bảng cùng có mã/họ tên phải chọn target; một bảng sinh viên rõ ràng giữa bảng phụ được nhận diện đúng. Mapping cột, schema Data/Total và phương thức read cùng scope.
- Resolve data function inline/global/lexical scope, không thu thập mọi object trên trang.
- Hàm động, tham số xung đột và vượt 128 có thông báo cần mapping; danh sách không bị cắt để làm kiểm tra thành công.
- Profile thủ công được giữ; đoạn script có side effect không được thực thi.
- Hostname từ cấu hình dùng trực tiếp; địa chỉ hệ thống/metadata/loopback production vẫn bị chặn tự động. App local HTTP loopback được dùng cho phát triển, không mở thành một env bypass cho deployment public.
- HTTP giữ hai Set-Cookie, giải nén gzip và xử lý timeout; không tự theo chuyển hướng. DNS kết nối HTTP(S) được ghim sau kiểm tra.
- Cookie/password mã hóa, RLS và scope đơn vị vẫn hoạt động với các migration cũ.

## Trình duyệt và phạm vi thử nghiệm

Chromium 143 headless qua Playwright theo lockfile. Production Next chạy với dịch vụ Auth/metadata giả lập tại cổng 3120/3133; demo tại 3100. Portal MVC hư cấu có 45 trường popup và thêm bảng thứ hai để tái hiện lỗi. File Excel tải được đọc lại kiểm tra nội dung/số dòng/mã 0 đầu. Không sử dụng mật khẩu, cookie hay dữ liệu EPU thật trong source.

Ảnh render nguồn và tra cứu mobile dùng kiểm tra nội bộ; không đóng gói screenshot trong source. RLS/migrations được kiểm tra riêng bằng PGlite, không mô tả HTTP fixture là Supabase cloud đã nghiệm thu.

## Chưa xác minh

Không có HTML/request màn hình EPU được cấp quyền hoặc tài khoản thật trong phiên này. Chưa đối chiếu bộ lọc, danh mục, dữ liệu và tổng kết quả EPU sau deploy. Không khẳng định đã sửa mọi biến thể script EPU: script tải ngoài, parameterMap/schema.parse tùy biến, hàm có nhánh/biến đổi phức tạp, biểu thức động hoặc danh mục phụ thuộc có thể cần profile/adapter riêng.

Chưa có môi trường Supabase cloud/SMTP/Vercel thực, database PG/MySQL/MSSQL thật, Safari/iOS hoặc benchmark 20.000 dòng/tải đồng thời. Source đầy đủ và build/test đạt ở phạm vi trên; Boss tự push/deploy, cần nghiệm thu nguồn thật.

## Giới hạn giữ nguyên

Nguồn Website đọc từng trang theo bộ lọc tại nguồn; API/database dùng snapshot tối đa 20.000. Xuất Website tối đa 20.000 hồ sơ và vòng đọc khoảng 40 giây; cần tab mở. Không có job nền bền vững, không lưu bản sao sinh viên dài hạn. OTP/CAPTCHA/SSO khác domain và yêu cầu thay phiên vẫn dừng để xử lý riêng; không tự ngắt thiết bị khác. Quyền theo đơn vị, chưa theo lớp/cột. Giữ khóa mã hóa qua deploy.
