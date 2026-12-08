# UNIHUB V1.1.3 — Simplified Sources & Filter Discovery Fix

Cổng dữ liệu & báo cáo đa đơn vị. Nâng cấp từ source V1.0.0 Boss cung cấp, đổi nhận diện toàn bộ sang UNIHUB; giữ tra cứu, hồ sơ, nhập/xuất Excel, PC/mobile và sáng/tối/hệ thống.

## Trạng thái kết nối EPU thực tế

Source V1.1.3 có luồng Website chạy và kiểm thử bằng portal MVC hư cấu. Đã đọc trang đăng nhập công khai của EPU ngày 08/12/2026 và triển khai cơ chế form/CSRF/mã hóa mật khẩu quan sát được. **Chưa có tài khoản hoặc request sau đăng nhập**, nên chưa nghiệm thu endpoint, danh mục, bộ lọc và trường sinh viên của EPU thật. Không cam kết chỉ URL/user/password là mọi màn hình tự hoạt động. Khi không nhận diện đủ cấu hình, ứng dụng báo Chờ ánh xạ màn hình; quản trị hoàn thiện hồ sơ request theo dữ liệu quan sát thực tế. Không có dữ liệu EPU thật trong source.

## V1.1.3 — Thay đổi chính

- Bỏ giao diện cấp/thu hồi host và API `/hosts`. Nguồn API/Website/database kết nối trực tiếp từ địa chỉ đã lưu bởi quản trị đơn vị; không đọc bảng `unihub_host_rules` hoặc env allowlist.
- Nhận diện bằng phân tích cú pháp JavaScript (Acorn), chỉ cấu hình Kendo Grid và `transport.read.data` gắn với bảng đó; không chạy script nguồn. Không quét các form/popup trên toàn trang để gom bộ lọc.
- Nếu chỉ có một bảng có cột mã + họ tên sinh viên thì chọn bảng đó. Nếu còn nhiều bảng phù hợp, báo Chờ ánh xạ và cho quản trị nhập `gridId`; không đoán endpoint.
- Giữ đầy đủ bộ lọc được ràng buộc, hỗ trợ tối đa 128 thay vì 20. Không cắt danh sách để làm kết nối thành công. Biểu thức động, tham số xung đột hoặc số lượng vượt phạm vi báo hướng dẫn tiếng Việt.
- Giữ quyền theo đơn vị, mật khẩu/session mã hóa và cấu hình cũ. Không cần chạy migration mới từ V1.1.2; vẫn cần đã áp dụng 001/002/003 như bản nguồn.

## 1. Kết quả của phiên bản

- Trang chủ hiển thị block các đơn vị được cấp quyền. Tạo EPU, DNTU hoặc đơn vị khác một lần, lưu lâu dài trong Supabase rồi chuyển workspace trên cùng domain.
- Mỗi đơn vị có mã, tên, slug, logo HTTPS, màu, trạng thái hoạt động và bật/tắt Sinh viên.
- Đăng nhập, đăng xuất, khôi phục/đặt mật khẩu, mời tài khoản. Cookie phiên HttpOnly; backend xác minh tài khoản bằng Supabase Auth.
- Quản trị tổng, quản trị đơn vị, người khai thác; quyền xuất cấp riêng cho người khai thác. Quyền quản trị đơn vị bao gồm quyền xuất. Quyền ở V1.1.1 theo đơn vị/vai trò, chưa chia theo từng lớp hoặc từng cột.
- Thêm nguồn Website: địa chỉ gốc + username/password; màn hình Sinh viên có đường dẫn tương đối và bật/tắt riêng. Connector form MVC eOffice EPU, cookie mã hóa trong Supabase, khóa yêu cầu theo nguồn để tránh đăng nhập đồng thời; không tự xác nhận ngắt phiên thiết bị khác.
- Tra cứu Website gửi bộ lọc tại nguồn, phân trang server, xem hồ sơ, chọn cột, xuất đủ kết quả theo bộ lọc đã tìm. Nguồn API/database/Excel vẫn giữ cơ chế snapshot cũ.
- Lưu nhiều nguồn API/database cho một đơn vị; chọn một nguồn chính của Sinh viên. Tài khoản/token/mật khẩu nguồn mã hóa AES-256-GCM với khóa chỉ có ở backend; UI không đọc lại secret.
- REST JSON: Base URL, endpoint GET, items/total path, Bearer/API key header/Basic/không xác thực, phân trang page/offset/không phân trang.
- PostgreSQL, SQL Server, MySQL: host/port/database, tài khoản chỉ đọc, TLS, schema/view báo cáo. Chỉ tạo SELECT với định danh kiểm tra và tham số phân trang; không nhận SQL tự do.
- Ánh xạ 16 trường chuẩn, ghép họ đệm + tên và thêm trường mở rộng; kiểm tra kết nối, xem trước tối đa 5 hồ sơ, lưu trạng thái/lỗi/thời điểm kiểm tra.
- Dashboard/tra cứu/hồ sơ dùng dữ liệu nguồn chính; lỗi không thay bằng dữ liệu demo. Xuất dữ liệu thật kiểm tra lại quyền và lấy lại dữ liệu ở backend trước khi tạo file.
- Chuyển đơn vị/tài khoản xóa dữ liệu, bộ lọc, lựa chọn và lịch sử tải lại file trong bộ nhớ để tránh lẫn dữ liệu.
- Nhật ký cấu hình, đọc dữ liệu và yêu cầu xuất được lưu dài hạn. Lịch sử tải lại file vẫn chỉ tối đa 10 file trong RAM của phiên, tách với nhật ký.

## 2. Phân biệt chế độ thật và minh họa

Khi chưa cấu hình backend, trang chủ hiển thị thông tin thiết lập. Nếu không đặt biến demo và chưa có Supabase URL, ứng dụng cho phép mở khu vực minh họa riêng `/demo-epu` (96 hồ sơ hư cấu) và `/demo-dntu` (32 hồ sơ khác). Cờ demo không tạo tài khoản hay bỏ qua kiểm tra của các API thật.

Khi triển khai thật, đặt `NEXT_PUBLIC_UNIHUB_ENABLE_DEMO=false`. EPU/DNTU thật không được tạo tự động; quản trị tổng tự thêm và cấu hình. Không đưa dữ liệu trường vào public/ hoặc mã nguồn. Chưa cấu hình nguồn thì ghi Chưa kết nối, không tạo dữ liệu giả.

Thông tin đơn vị, thành viên, nguồn mã hóa và nhật ký lưu ở Supabase. Dữ liệu sinh viên được lấy theo yêu cầu, không tự sao chép toàn bộ vào Supabase. Excel nhập vẫn chỉ trong RAM của workspace hiện tại và không gửi server; reload/đóng trang/chuyển đơn vị sẽ mất nguồn Excel trong phiên. Cần giữ file gốc.

## 3. Kiến trúc và yêu cầu

- Node **24.x**, npm theo Node, Next.js **16.5.1**, React **19.3.1**; phiên bản cụ thể các dependency nằm trong package-lock.json.
- Vercel chạy website và API Node.js. Supabase dùng cho Auth và kho cấu hình/nhật ký PostgreSQL.
- `lib/server/` giữ code khóa đặc quyền, mã hóa, quyền và adapter. Các client admin chỉ tồn tại phía server. Các bảng cấu hình dùng tiền tố `unihub_`.
- RLS cho dữ liệu ứng dụng; authenticated chỉ được SELECT các bảng cho phép theo policy. Nguồn/kết nối và mọi thao tác ghi đi qua backend kiểm tra quyền; bảng nguồn không được cấp quyền trực tiếp cho anon/authenticated.
- SQL migration là thay đổi tăng dần, không xóa/reset dữ liệu. Không chạy migration UNIHUB lên database sinh viên của trường.
- Font Be Vietnam Pro tự lưu trữ, có giấy phép OFL trong public/fonts. Source giữ riêng module, bộ lọc, Excel và adapter để bổ sung phân hệ sau này.

## 4. Chạy local ngay

Giải nén, mở terminal tại thư mục `UNIHUB` chứa package.json:

```bash
npm ci
npm run dev -- --hostname 127.0.0.1
```

Mở http://127.0.0.1:3000. Khi không có cấu hình Supabase sẽ chỉ có thiết lập/minh họa. Để chủ động bật minh họa, tạo `.env.local` với `NEXT_PUBLIC_UNIHUB_ENABLE_DEMO=true`; không dùng cờ này như tài khoản test cho nguồn thật.

Muốn dùng backend thật, tạo `.env.local` từ `.env.example` và cấu hình phần tiếp theo. Không commit file secret. Lưu ý: sao chép `.env.example` nguyên trạng có cờ demo=false sẽ ẩn demo cho đến khi bật lại hoặc thiết lập backend.

## 5. Tạo Supabase và chạy migration

1. Cài mới: chạy lần lượt `001_unihub_multi_institution.sql` → `002_in_app_host_rules.sql` → `003_website_sources.sql` trong SQL Editor của Supabase UNIHUB. Nâng từ **V1.1.1** đã áp dụng 001/002: chỉ chạy **003_website_sources.sql** trước khi deploy source mới. File TXT gửi riêng lần này chứa đúng migration 003, không gồm migration cũ. Không chạy SQL này trên database của trường.
2. Migration tạo profiles, institutions, memberships, sources, audit log; RLS, hàm lưu nguồn nguyên tử, hàm tìm tài khoản theo email và trigger profile từ Auth. Không chèn EPU/DNTU thật hoặc tài khoản mặc định.
3. Vào Authentication → Users, tạo tài khoản quản trị đầu tiên và xác nhận email bằng cơ chế của Supabase. Trigger tạo profile; các user cũ được bổ sung profile khi chạy migration.
4. Cấp quản trị tổng bằng SQL Editor, thay email đúng của Boss:

```sql
update public.unihub_profiles
set is_global_admin = true
where email = 'YOUR_ADMIN_EMAIL';
```

5. Kiểm tra tài khoản đã có đúng một dòng profile và `is_global_admin=true`. Quyền này không được lấy từ user metadata hay form đăng ký công khai.
6. Không cần tự tạo policy cấp ghi cho authenticated. Làm như vậy có thể phá vỡ mô hình kiểm soát quyền ở backend.

## 6. Biến môi trường

| Biến                           | Nơi lấy / ý nghĩa                                                                                       | Phạm vi                                 |
| ------------------------------ | ------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| NEXT_PUBLIC_SUPABASE_URL       | Project Settings → API, URL Supabase                                                                    | Public configuration                    |
| NEXT_PUBLIC_SUPABASE_ANON_KEY  | Publishable/anon key của cùng dự án                                                                     | Public key, không phải service key      |
| SUPABASE_SERVICE_ROLE_KEY      | Service role key trong API settings, chỉ backend                                                        | Secret                                  |
| UNIHUB_ENCRYPTION_KEY          | 32 byte ngẫu nhiên, mã hóa base64                                                                       | Secret, giữ ổn định giữa các lần deploy |
| UNIHUB_APP_URL                 | Origin chính xác, ví dụ `https://your-app.vercel.app` hoặc `http://127.0.0.1:3000`, không có dấu / cuối | Backend, kiểm tra origin và callback    |
| NEXT_PUBLIC_UNIHUB_ENABLE_DEMO | false cho vận hành; true cho khu minh họa riêng                                                         | Public configuration                    |

Tạo khóa mã hóa trên máy của Boss:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Giữ khóa ở nơi an toàn và trong biến môi trường backend. Không đổi/xóa khóa tùy tiện sau khi đã lưu nguồn: secret cũ sẽ không giải mã được; cần khôi phục đúng khóa hoặc nhập lại thông tin kết nối. Không tạo service key, password database hay encryption key trong client, Git hoặc localStorage.

Preview và Production cần `UNIHUB_APP_URL` đúng URL của môi trường tương ứng. Thay biến môi trường trên Vercel cần redeploy. Địa chỉ nguồn được lưu trong cấu hình từng trường; không có bước cấp host và không cần thêm env nguồn khi đổi trường.

## 7. Cấu hình email và khôi phục mật khẩu

Trong Supabase Authentication → URL Configuration, đặt Site URL trùng UNIHUB_APP_URL và cho phép redirect `/auth/confirm` của domain/local tương ứng. Cấu hình SMTP của đơn vị nếu cần gửi thư thực tế, kiểm tra giới hạn gửi của dịch vụ.

Với email template dạng token hash, URL nút trong **Reset Password**:

```html
<a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery"
  >Đặt mật khẩu mới</a
>
```

Với **Invite User**, dùng `type=invite` thay cho recovery. Callback chỉ chuyển đến trang nội bộ đặt mật khẩu, không chấp nhận URL đích tùy ý. Có hỗ trợ exchange code PKCE ở callback khi Supabase trả code.

Quản trị tổng mời tài khoản tại `/admin`; sau đó vào Quản trị đơn vị → Thành viên để cấp quyền theo email. Bản này không có form đăng ký công khai. Thành viên tự dùng Quên mật khẩu khi cần. Gửi email thật và callback trên domain thật cần được kiểm tra sau deploy; môi trường xây dựng chưa có tài khoản SMTP/Supabase của Boss.

## 8. Cấu hình các trường và nguồn dữ liệu

### Tạo đơn vị

Đăng nhập quản trị tổng → Quản lý → Thêm đơn vị → mã EPU, slug epu, tên/logo/màu → bật Sinh viên → Lưu. Làm tương tự DNTU. Dữ liệu lưu ở Supabase, tồn tại qua logout/login và reload. Đường dẫn ví dụ:

- `/`: danh sách trường được cấp quyền.
- `/epu`: danh mục phân hệ EPU.
- `/epu/students/search`: tra cứu EPU.
- `/epu/sources`: cấu hình nguồn EPU, chỉ quản trị.
- `/epu/settings`: nhận diện/thành viên/nhật ký EPU.
- `/dntu/...`: cấu hình và dữ liệu riêng DNTU.

API dùng **UUID đơn vị**, ví dụ `/api/institutions/{UUID}/students`; backend không tin rằng đổi slug/UUID là có quyền.

### REST API JSON

Nhập Base URL và endpoint GET của API được phép; không phải URL trang đăng nhập HTML. Chọn cách xác thực, thông tin bí mật, đường dẫn danh sách JSON (ví dụ `data.items`, hoặc trống nếu là mảng gốc), đường dẫn tổng số dòng và cách phân trang.

Ví dụ JSON nguồn:

```json
{
  "data": [
    {
      "student_code": "00123456",
      "full_name": "Nguyễn Minh An",
      "class_name": "CNTT26A1"
    }
  ],
  "total": 1
}
```

Ánh xạ code → student_code, fullName → full_name, className → class_name. Cấu hình các trường khác theo JSON thực tế. API page/offset dùng tên tham số do Boss cấu hình; phải trả danh sách ổn định, không trùng mã. Khi total có, số dòng cuối phải khớp; không được trả một trang rồi coi là đầy đủ. API không có total được đọc tiếp đến trang rỗng. API không phân trang phải trả đủ danh sách.

Hỗ trợ Bearer token tĩnh, API key trong header, Basic hoặc không xác thực; adapter REST này chưa có OAuth tự làm mới token hoặc GraphQL. Đăng nhập eOffice dùng loại nguồn Website riêng. API bắt buộc HTTPS, trừ trường hợp HTTP dùng cho địa chỉ nội bộ hợp lệ; nguồn công khai cần HTTPS; không theo redirect sang host khác. Endpoint không nhận URL khác hoặc query string bí mật.

### Database chỉ đọc

Chọn PostgreSQL / SQL Server / MySQL, nhập host/port/database và tài khoản được cấp riêng. Khuyến nghị view báo cáo một dòng cho mỗi sinh viên, có mã duy nhất. Nhập schema và view (MySQL dùng view trong database đã cấu hình). Tên schema/view/cột dùng chữ ASCII, số và dấu gạch dưới; nếu nguồn dùng tên phức tạp, tạo view alias phù hợp ở phía đơn vị.

Không dán SQL hoặc connection string vào trường host. PostgreSQL/MySQL dùng transaction read-only; tất cả adapter chỉ tạo SELECT với định danh kiểm tra. Tuy vậy tài khoản ở nguồn vẫn cần được DBA giới hạn quyền đọc đúng view; ứng dụng không thay thế phân quyền database.

TLS mặc định bật, không bỏ qua chứng chỉ sai. Nguồn nội bộ phải có đường mạng/cầu nối/API được đơn vị cho phép; nhập địa chỉ không tự tạo VPN hoặc làm Vercel truy cập được LAN. Nếu chứng chỉ nội bộ chưa được tin cậy, cần giải quyết ở tầng kết nối được quản trị thay vì coi là đã kết nối.

### Lưu, kiểm tra và nguồn chính

Chọn Ánh xạ dữ liệu, điền cột hoặc đường dẫn JSON. Bắt buộc mã + họ tên hoặc mã + họ đệm + tên. Nhập cột mở rộng phân cách bằng dấu phẩy. Lưu xong chọn Kiểm tra & xem trước: tối đa 5 hồ sơ đã ánh xạ. Nguồn đầu tiên tự thành nguồn chính; khi chuyển nguồn chính việc cập nhật là nguyên tử trong một đơn vị, không tác động đơn vị khác.

Thông tin xác thực đã lưu không được điền ngược vào form. Để trống để giữ; nhập giá trị mới để thay. Đổi loại nguồn cần nhập lại credentials phù hợp. Sửa cấu hình sẽ xóa trạng thái kiểm tra cũ và dữ liệu phiên; kiểm tra lại trước khi khai thác.

## 9. Dữ liệu thật, giới hạn và xuất Excel

Nguồn API/database giữ giới hạn nền tảng **20.000 hồ sơ/lần lấy**. Backend đọc phân trang từ nguồn và chỉ trả snapshot đầy đủ trong giới hạn; bảng/dashboard lọc, phân trang trong snapshot đã nhận. Đây chưa phải giao diện truy vấn server từng trang cho dữ liệu không giới hạn. Quá giới hạn, nguồn lặp trang, tổng không khớp, lỗi quyền/TLS hoặc timeout thì báo lỗi; không trả một phần như toàn bộ dữ liệu.

Một trang API tối đa 8 MB, mỗi lần gọi timeout 10 giây, vòng lấy nguồn có giới hạn thời gian khoảng 40 giây. Các route đọc/xuất đặt maxDuration 60 giây, vẫn phụ thuộc giới hạn gói Vercel và đường mạng thực tế. Nguồn lớn/chậm cần giới hạn view/endpoint hoặc phát triển tiếp cơ chế truy vấn quy mô lớn.

Trước khi xuất nguồn thật, backend kiểm tra lại quyền và lấy snapshot mới; số liệu có thể đổi nếu nguồn đã cập nhật sau lần xem trước. Filter áp dụng cùng hàm chuẩn của danh sách. Sinh viên đã chọn có thể gồm các dòng đang bị ẩn bởi bộ lọc mới; kiểm tra phạm vi trước xuất. Mã/điện thoại ghi dạng văn bản, chuỗi bắt đầu = không thành công thức. Thứ tự cột theo cấu hình; thứ tự dòng theo nguồn.

Với Excel nhập, yêu cầu xuất chỉ gửi nhật ký số lượng/cột để kiểm tra quyền, không tải nội dung Excel lên server. File tạo trong tab hiện tại; chưa có job xuất chạy nền khi đóng tab. Mẫu báo cáo cá nhân và thống kê tùy chỉnh vẫn theo roadmap V1.4/V1.3.

## 10. Kiểm tra source

```bash
npm ci
npm run typecheck
npm test
npm run build
npm run start -- --hostname 127.0.0.1
```

Chạy kiểm tra trình duyệt:

```bash
npx playwright install chromium
npm run build
npm run test:e2e
```

Nếu đã có Chromium, đặt `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` phù hợp máy. Playwright tự chạy hai production server: 3100 (setup/demo) và 3120 (Supabase HTTP contract fixture ở 3133). Các tài khoản/khóa trong script QA là dữ liệu thử, không được ứng dụng sử dụng và không tạo đăng nhập mặc định trong production. SQL RLS được kiểm tra bằng PostgreSQL PGlite, không chỉ kiểm tra chuỗi SQL. Chi tiết và giới hạn xác minh tại VALIDATION.md.

## 11. Push GitHub và deploy Vercel

Boss tự thực hiện theo phân công. Với repo mới trống, trong thư mục UNIHUB:

```bash
git init
git add .
git commit -m "UNIHUB V1.1.3 - Simplified Sources and Filter Discovery Fix"
git branch -M main
git remote add origin https://github.com/YOUR_ACCOUNT/YOUR_REPOSITORY.git
git push -u origin main
```

Nếu repo đã có commit/source, clone/fetch và tích hợp vào checkout trước. Không force push để xử lý fetch first. Với repo đang giữ nguyên source V1.0.0 ở root, thay thế bộ source ở cùng root và xóa các route cũ `app/students`, `app/sources` cùng file cũ theo diff; tránh để các file cũ tồn tại song song. Thư mục gốc mới là UNIHUB; nếu repo lồng thư mục, sửa Root Directory của Vercel tương ứng.

Vercel → import repo → framework Next.js → Root Directory chứa package.json → Node **24.x** → Install **npm ci** → Build **npm run build** → Output Directory mặc định Next.js. Điền env theo bảng ở trên, chạy migration tại Supabase trước, rồi deploy. Không cần BLOB_READ_WRITE_TOKEN trong phiên bản này.

Sau deploy: kiểm tra login/reset email, tạo EPU và DNTU, lưu/test từng nguồn thật, cấp viewer chỉ EPU, kiểm tra viewer không mở DNTU hoặc xuất khi chưa cấp quyền; đổi trường và đối chiếu mã/tổng số với nguồn. Chỉ ghi nhận kết nối thật thành công khi đã kiểm tra bằng thông tin nguồn được cấp. Chưa có URL deploy hoặc kết nối EPU/DNTU thật được kiểm chứng trong bàn giao này.

## 12. Nâng cấp, khôi phục và phát triển tiếp

Giữ file Excel gốc/xuất kết quả đang dùng trước khi nâng cấp. Migration không chuyển dữ liệu RAM của V1.0.0 lên server. Sao lưu Supabase và giữ khóa mã hóa ổn định. Khi rollback source, không tự xóa bảng unihub_; bản cũ không dùng chúng. Không reset database trường hoặc Supabase để nâng phiên bản.

| Hiện tượng                            | Cách xử lý                                                            |
| ------------------------------------- | --------------------------------------------------------------------- |
| Trang chủ hiện thiết lập              | Kiểm tra 5 biến backend bắt buộc, redeploy                            |
| Không thấy block trường sau đăng nhập | Quản trị tổng tạo đơn vị và cấp membership; kiểm tra unit active      |
| Không thấy quyền quản trị tổng        | Tạo profile qua Auth rồi chạy lệnh bootstrap SQL đúng email           |
| Không gửi được email/reset            | Kiểm tra SMTP, rate limit, Site URL, Redirect URL và email template   |
| Không lưu nguồn được                  | Kiểm tra migration, service key, encryption key và thông báo ánh xạ   |
| Host bị chặn                          | Kiểm tra hostname/IP và đường mạng; không còn bước cấp host           |
| Nguồn nội bộ không truy cập được      | Kiểm tra mạng/cầu nối được cấp, không chỉ thêm allowlist              |
| Giải mã secret lỗi                    | Khôi phục đúng encryption key hoặc nhập lại credentials               |
| API trả 401/403                       | Kiểm tra token/tài khoản nguồn; quyền UNIHUB không tự cấp quyền nguồn |
| Tổng không khớp hoặc mã trùng         | Kiểm tra total path, page/offset, view một dòng/sinh viên             |
| Excel mất sau reload/chuyển trường    | Nhập lại file gốc; đây là nguồn trong phiên, không phải lưu lâu dài   |

Cấu trúc: app/[unit]/ là workspace; app/api/ là backend; components/ là UI; lib/server/ giữ xác thực/adapter; supabase/migrations/ giữ SQL; tests/ và scripts/qa-live-server.ts chỉ phục vụ kiểm tra.

Bản kế tiếp: **V1.2.0 — Advanced Student Search & Export**, bộ lọc AND/OR theo nhóm, nhiều giá trị, khoảng ngày/số, dán nhiều mã, quản lý trường và xuất linh hoạt. Gửi ZIP mới nhất này khi tiếp tục nâng cấp.

## Cấu hình nguồn trực tiếp trên app

Quản trị đơn vị mở Nguồn dữ liệu → Thêm nguồn → nhập địa chỉ và thông tin xác thực → Kiểm tra. Không cần quản trị tổng cấp host trước. Các env UNIHUB_ALLOWED_API_HOSTS, UNIHUB_ALLOWED_DB_HOSTS và UNIHUB_ALLOW_PRIVATE_HOSTS từ bản cũ không được sử dụng.

Bảng `unihub_host_rules` và migration 002 được giữ để không phá dữ liệu/khả năng quay lại, nhưng app V1.1.3 không đọc hay sửa bảng này. Không phải xóa bảng hoặc chạy lại SQL. Nếu quay lại V1.1.2, danh sách host cũ lại áp dụng.

Việc bỏ cấp host không tạo đường mạng/VPN. Database nội bộ vẫn phải truy cập được từ máy chạy UNIHUB. Tài khoản quản trị nguồn cần được đơn vị cấp quyền.

`npm run test:http` kiểm tra nguồn REST trên production server thử nghiệm cục bộ, không có bảng host-policy trong fixture; cần cổng 3120/3133 trống.

## 14. Nguồn Website và màn hình eOffice

### Thao tác của quản trị

1. Mở EPU → Nguồn dữ liệu. Quản trị đơn vị trực tiếp nhập địa chỉ website; không thêm host ở nơi khác hoặc env Vercel.
2. Thêm nguồn → Website · eOffice EPU. Nhập tên, địa chỉ gốc `https://eoffice.epu.edu.vn/`, username/password có quyền đọc sinh viên. Địa chỉ gốc không gồm đường dẫn màn hình. Chọn nguồn chính nếu muốn sử dụng cho Sinh viên.
3. Trong Màn hình tích hợp, chỉ nhập `/QLSV/HSSV_DanhSachHoSoSinhVien`; bật màn hình. Nguồn hiện có một binding Sinh viên, cấu trúc profile có thể mở rộng sau; chưa có trình quản lý mọi phân hệ/màn hình tùy ý.
4. Lưu rồi chọn **Kiểm tra kết nối**. Việc lưu không đồng nghĩa đã đăng nhập thành công. `Đã kiểm tra` xác nhận mở màn hình và có cấu hình request/field; cần tra cứu đối chiếu eOffice để nghiệm thu dữ liệu.
5. Nếu app báo Chờ ánh xạ, mở cấu hình → Ánh xạ kỹ thuật. Phần này dành cho người tích hợp khảo sát request thật, không phải người dùng tra cứu. Không nhập cookie/token/mật khẩu vào JSON.

### Đăng nhập và phiên

Connector GET form tại `/login.html`, giữ cookie, đọc hidden CSRF. Nếu nhận diện cơ chế PMTEncryptData/GetPrivateKey của trang EPU, lấy thông tin mã hóa theo username và dùng PBKDF2-SHA1/AES-CBC tương thích script công khai trước khi POST. Đây là giao thức của nguồn, không thay thế mã hóa AES-256-GCM dùng cho secret/session lưu trong UNIHUB.

Sau đăng nhập luôn GET màn hình để kiểm tra; không coi HTTP 200 là thành công nếu bị trả về form login. Cookie giữ phía server, mã hóa theo UUID đơn vị/nguồn; phiên cache 15 phút, kiểm tra trên nguồn mỗi request. Có lease database theo nguồn; yêu cầu đồng thời nhận thông báo thử lại, lease hết sau 120 giây nếu request chết.

Phiên hết hạn được thử đăng nhập lại một lần khi kiểm tra màn hình. Nếu thất bại/OTP/CAPTCHA/thiết bị khác, lưu trạng thái Cần xác thực lại và không tiếp tục tự thử mật khẩu ở mỗi request; quản trị cập nhật thông tin hoặc chọn Kết nối lại. Không tự gửi ConfirmPortalSession để ngắt phiên ở máy khác. Nên dùng tài khoản tích hợp riêng. Không hỗ trợ SSO qua domain khác hoặc trình duyệt tự động ở bản này.

### Nhận diện màn hình và ánh xạ kỹ thuật

Không thực thi script của nguồn và không nhúng HTML nguồn vào UNIHUB. Connector đọc cấu trúc Kendo Grid khai báo trong inline script và DOM bảng có ID. Chọn một bảng đích rõ ràng rồi chỉ đọc object/hàm `transport.read.data` được bảng đó tham chiếu. Hỗ trợ hàm khai báo, hàm inline/arrow, biến object/function và phạm vi từ vựng đơn giản, kể cả tham chiếu hàm global giữa inline scripts; không chạy JavaScript. `.val()` và `.data("kendoDropDownList"|"kendoComboBox").value()` có thể gắn với control; danh mục select HTML và mapping cột nằm trong đúng bảng. Hàm có nhánh/biến đổi phức tạp, parameterMap/schema.parse tùy biến, code tải ngoài hoặc danh mục phụ thuộc cần profile/adapter rõ ràng.

Các thuộc tính JSON `config.website`:

| Thuộc tính                                          | Ý nghĩa                                                                                                             |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| gridId / filterMode                                 | ID bảng tùy chọn; auto nhận diện theo binding, manual dùng đúng filters khai báo (kể cả danh sách rỗng có chủ đích) |
| loginPath                                           | Đường dẫn form đăng nhập nội bộ, mặc định /login.html                                                               |
| screenPath / screenEnabled                          | Màn hình Sinh viên và trạng thái                                                                                    |
| dataPath                                            | Endpoint JSON đọc danh sách; để trống để nhận diện Kendo nếu tương thích                                            |
| method / encoding                                   | GET hoặc POST; form hoặc json                                                                                       |
| itemsPath / totalPath                               | Đường dẫn JSON danh sách/tổng, mặc định Data/Total; bắt buộc có tổng                                                |
| pageParam / sizeParam                               | Tham số số trang bắt đầu từ 1 và kích thước trang; mặc định page/pageSize                                           |
| filters                                             | Mỗi bộ lọc: id, label, param; control là id/name select để đọc danh mục HTML                                        |
| optionsPath / optionsItems / valueField / textField | Thuộc từng filter, endpoint danh mục JSON GET cùng origin, tối đa 1.000 lựa chọn; mặc định Value/Text               |
| detailPath / detailParam / detailItemsPath          | Tùy chọn endpoint JSON GET hồ sơ chi tiết, tham số mã và đường dẫn đối tượng; mặc định không có endpoint chi tiết   |

Ví dụ cấu trúc hư cấu (không phải hợp đồng EPU đã xác minh):

```json
{
  "loginPath": "/login.html",
  "screenPath": "/QLSV/HSSV_DanhSachHoSoSinhVien",
  "screenEnabled": true,
  "dataPath": "/example/student-read",
  "method": "POST",
  "encoding": "form",
  "itemsPath": "Data",
  "totalPath": "Total",
  "pageParam": "page",
  "sizeParam": "pageSize",
  "filters": [
    {
      "id": "faculty",
      "label": "Khoa",
      "param": "MaKhoa",
      "control": "Faculty"
    }
  ]
}
```

Ánh xạ trường JSON riêng ở `config.mapping`, ví dụ `{"code":"MaSinhVien","fullName":"HoTen","className":"TenLop"}`. Giữ mã dạng chuỗi. Dùng đường dẫn JSON lồng nhau nếu phản hồi có cấu trúc lồng. Các tên trên chỉ minh họa, phải đối chiếu dữ liệu thật.

### Tra cứu, hồ sơ và xuất

- Mở Sinh viên → Tra cứu hồ sơ để nạp danh mục. Chọn điều kiện rồi bấm Tìm kiếm. Bộ lọc gửi theo mã của nguồn; chỉ gửi điều kiện được profile khai báo. Chưa có bộ lọc AND/OR tổng quát trong bản này.
- Kết quả lấy 25 dòng/trang, tổng từ nguồn, không tải toàn bộ để lọc tại browser. Nguồn Website không dùng snapshot giới hạn 20.000 cho việc xem từng trang; quy mô thực tế còn phụ thuộc nguồn. Dashboard Website không dựng thống kê toàn trường từ một trang.
- Xem hồ sơ hiển thị trường trong kết quả; nếu cấu hình detailPath thì lấy JSON chi tiết bằng phiên nguồn. Không có endpoint chi tiết thì không tự bịa địa chỉ còn thiếu.
- Xuất dùng **bộ lọc của lần tìm kiếm đã áp dụng**, không lấy điều kiện đang nhập dở. Đọc đủ các trang, kiểm tra tổng/mã trùng; nếu có detailPath và cột yêu cầu còn trống thì bổ sung từng hồ sơ. Tối đa 20.000 dòng và khoảng 40 giây vòng đọc, mỗi request mạng 10 giây; hồ sơ chi tiết có thể cần thu hẹp bộ lọc. File chỉ được tạo khi lấy đủ. Cần giữ tab mở, chưa có worker nền.
- Danh sách có thể thay đổi giữa tìm kiếm và xuất. Export lấy lại từ nguồn tại thời điểm xuất; tổng thay đổi giữa các trang xuất thì hủy. Không bảo đảm snapshot lịch sử hoặc tính nhất quán giao dịch của hệ thống ngoài.
- File/lịch sử download vẫn ở RAM, audit ở Supabase. Cookie không được trả client. Người xem không có can_export bị chặn tại API xuất.
- API Website: POST `/api/institutions/{UUID}/website/metadata|search|export|detail`; kiểm tra Origin, Auth, membership, module và quyền. Không có proxy URL tùy ý cho người dùng.

### Giới hạn và nghiệm thu EPU

Đã khảo sát được HTML đăng nhập công khai. URL màn hình sinh viên chưa đăng nhập chuyển về login; chưa đọc màn hình được cấp quyền, chưa biết hợp đồng bộ lọc/dữ liệu thật. Cần tài khoản có quyền và khảo sát sau đăng nhập để cấu hình profile, so sánh danh sách, tổng, lớp/khoa và địa chỉ với eOffice. Nếu nguồn trả bảng HTML thuần, lệnh gọi JavaScript động, phân trang offset khác hoặc danh mục phụ thuộc nhiều cấp, cần bổ sung adapter tương ứng; không khẳng định tự hỗ trợ mọi trường hợp.

UNIHUB trên Vercel phải truy cập được mạng của nguồn. Không tắt kiểm tra TLS. HTTP chỉ dùng cho địa chỉ nội bộ; HTTPS cho nguồn công khai. Tắt nguồn để ngừng truy vấn mới.

### Nâng cấp và quay lại

Từ V1.1.1: sao lưu cấu hình/Supabase theo quy trình của Boss → chạy 003 → deploy source → cấu hình Website → nghiệm thu. 001/002 không cần chạy lại. Migration 003 thêm loại nguồn và kho session mã hóa, không thay credential/nguồn API/database cũ. Khi quay lại V1.1.1, chọn API/database làm nguồn chính trước; giữ bảng session/migration, không drop dữ liệu. Không đổi khóa mã hóa khi nâng cấp.

## Vận hành và phạm vi V1.1.3

Nguồn công khai dùng HTTPS. Tự kiểm tra hostname/DNS, chặn loopback/vùng hệ thống và metadata từ production; khi chạy app local với UNIHUB_APP_URL là HTTP localhost/127.0.0.1 thì cho phép nguồn loopback để phát triển/thử nghiệm. Địa chỉ riêng LAN có thể kết nối trực tiếp nếu máy chủ có đường mạng. HTTP transport giữ nguyên origin, xác minh TLS và ghim kết quả DNS đã kiểm tra cho từng kết nối; không tự theo redirect. Website chỉ theo chuyển hướng cùng origin và có giới hạn; cookie không gửi domain khác.

Bản này sửa lỗi `filters: Too big: expected array to have <=20 items` bằng giới hạn đúng phạm vi tìm kiếm và giữ đủ bộ lọc, không chỉ tăng ngưỡng. Kết quả nhận diện chưa chắc chắn trả `ready=false` và lưu `mapping_required`, không phải đã lấy được dữ liệu sinh viên. Mã bảng (tùy chọn) có trên form quản trị; JSON nâng cao có `filterMode: "manual"` khi cần request được cấu hình rõ. `filters` đã khai báo ở bản cũ được giữ nguyên và được coi là mapping thủ công.

Nâng từ V1.1.2: chỉ thay source và deploy; không cần migration mới, không tạo lại khóa mã hóa, không xóa nguồn/session/Supabase. Cấu hình mới có giá trị mặc định tương thích; phiên cũ được tái dùng khi fingerprint tương thích. Nếu nguồn cần xác nhận ở thiết bị khác, vẫn không tự ngắt phiên đó.

Chưa có HTML/request EPU được cấp quyền hoặc credential thử nghiệm trong phiên xây dựng. Đã kiểm tra bằng fixture tái hiện hơn 20 trường popup, nhiều bảng, filter thực sự >20 và cấu hình mơ hồ. Cần đối chiếu kết quả trên EPU thật sau deploy; có thể vẫn cần ánh xạ request cụ thể nếu script nguồn không thuộc dạng hỗ trợ.

### Đồng bộ repository khi nâng từ V1.1.2

Cần đồng bộ đầy đủ cả tệp thêm/sửa và tệp bị loại bỏ. Nếu dùng Zipverra, chọn chế độ đồng bộ có xóa tệp cũ không còn trong ZIP; nếu dùng git, xem diff và xóa các tệp dưới đây trước build/commit:

- `components/host-policy.tsx`
- `app/api/institutions/[id]/hosts/route.ts`
- `tests/hosts.spec.ts`
- `scripts/qa-hosts-http.ts` (đổi thành `scripts/qa-sources-http.ts`)

Không chỉ chép đè tệp mới rồi giữ lại route/test cũ. Giữ `.env` của deployment và khóa mã hóa hiện có; không đưa secret vào Git. Không cần chạy SQL mới từ V1.1.2.
