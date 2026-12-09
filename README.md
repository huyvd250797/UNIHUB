# UNIHUB V0.1.0 — eOffice Connection Proof

App riêng để thử đăng nhập eOffice EPU bằng tài khoản trường, giữ phiên trên server, tra cứu sinh viên theo lớp, đọc địa chỉ và kiểm chứng phân trang.

**Trạng thái: source đã xây dựng; kết nối độc lập với tài khoản EPU thật chưa nghiệm thu.** Không coi việc khảo sát eOffice bằng một phiên trình duyệt có sẵn là bằng chứng server của app đã đăng nhập thành công. Xem `VALIDATION.md` để phân biệt kiểm tra tự động với nghiệm thu nguồn thật.

## 1. Bản này có gì?

- Giao diện riêng, responsive desktop/mobile; Light / Dark / System; font tiếng Việt đóng gói local.
- Đăng nhập bằng tài khoản eOffice, không cần tạo tài khoản UNIHUB hoặc Supabase.
- Server mở một Chromium context riêng cho mỗi phiên, thao tác form đăng nhập chính thức. Không tự viết lại thuật toán mã hóa mật khẩu của trường.
- Nếu eOffice yêu cầu thay thế phiên ở thiết bị khác: hiển thị xác nhận trên app, chỉ tiếp tục khi người dùng chọn **Đồng ý đăng nhập**. **Không đồng ý** ở bên trái.
- Giữ cookie eOffice trong RAM của worker. Trình duyệt người dùng chỉ nhận cookie app HttpOnly/SameSite=Strict chứa ID ngẫu nhiên.
- Danh mục khóa học và lớp đọc từ nguồn. Một lần truy vấn chỉ chọn một lớp.
- Trang đầu và trang kế tiếp; tổng số bản ghi; họ tên được ghép từ họ đệm + tên.
- Đọc chi tiết theo từng sinh viên: tỉnh/huyện/xã phường thường trú, địa chỉ thường trú, liên lạc, tạm trú. Không tự suy diễn địa chỉ nếu nguồn trống.
- Tác vụ kiểm chứng một lớp: đọc đủ trang, phát hiện trùng MSSV/ID, đọc địa chỉ toàn lớp hoặc tối đa 3 hồ sơ mẫu, đối chiếu số lượng nhập tay, dừng tác vụ, tải biên bản JSON **chỉ chứa số liệu kiểm chứng**.
- Nếu đọc lỗi, thay đổi cấu trúc, chạm giới hạn hoặc lệch số lượng: không báo hoàn tất.

Chưa thuộc V0.1.0: biểu đồ, bộ lọc đầy đủ, mẫu báo cáo cá nhân, xuất toàn bộ dữ liệu ra Excel, nhiều trường, database, SSO/OTP/CAPTCHA và lưu phiên qua lần khởi động lại worker.

## 2. Kiến trúc và triển khai

```text
Giao diện Next.js -> API cùng domain của app -> Worker Chromium -> eOffice EPU
```

Đây là web app riêng, không có extension. Worker thao tác trên website bằng trình duyệt server và đọc DOM, không có API chính thức do trường cấp. Request của bảng được chờ để bảo đảm dữ liệu tải xong, còn nội dung được đọc từ bảng và chi tiết đã render. **Không** có chức năng sao chép cookie từ Chrome của Boss.

- **Giao diện:** Next.js 16.5.1 / React 19.3.1 / TypeScript 5.9.3.
- **Connector:** Node.js 24 / Playwright 1.65.2 / Chromium.
- **Không có database. Không cần migration.** Chỉ cấu hình hạ tầng worker trong biến môi trường; tài khoản eOffice nhập trên app.
- UI có thể deploy Vercel. **Worker Chromium phải chạy riêng trên máy/VPS/container hoạt động liên tục**; ZIP này không triển khai browser lâu dài trong Vercel Functions.
- Giai đoạn proof: một worker instance, tối đa 10 phiên (kể cả phiên chờ xác nhận), tối đa 2 đăng nhập đang xử lý. Restart worker khiến mọi phiên phải đăng nhập lại.
- Một tác vụ proof tối đa 500 sinh viên / 100 trang. Đây là giới hạn có thông báo, không cắt dữ liệu rồi báo đủ.

## 3. Chạy local nhanh

Cần Node.js **24.x**, npm, Windows/macOS/Linux được Playwright hỗ trợ và mạng truy cập eOffice. Mở terminal trong thư mục `UNIHUB` chứa `package.json`:

```bash
npm ci
npm run setup
npx playwright install chromium
npm run dev
```

Linux có thể cần:

```bash
npx playwright install --with-deps chromium
```

Mở `http://localhost:3000`. `npm run dev` khởi động cả web và worker. Giữ terminal chạy, Ctrl+C để dừng cả hai. `npm run setup` tạo `.env.local` với khóa nội bộ ngẫu nhiên; nếu file đã có thì không ghi đè.

Nếu máy đã cài Chrome phù hợp và không tải được Chromium, điền `CHROMIUM_EXECUTABLE_PATH` bằng đường dẫn binary thật trong `.env.local`. Không dùng đường dẫn shortcut. Không tắt kiểm tra TLS để xử lý lỗi chứng chỉ nguồn.

## 4. Thử đúng luồng V0.1.0

1. Đăng nhập app bằng tài khoản eOffice được cấp quyền xem sinh viên. Không gửi mật khẩu trong chat hay ghi vào source.
2. Nếu có xác nhận phiên khác: xem hệ quả rồi tự quyết định. Việc đồng ý có thể làm phiên eOffice trên thiết bị khác mất hiệu lực.
3. Chọn khóa (tùy chọn), tìm tên lớp, chọn đúng một lớp rồi bấm **Tra cứu**.
4. Đối chiếu tổng số và một vài MSSV với màn hình eOffice. Bấm **Trang kế tiếp**; kiểm tra không lặp trang.
5. Bấm MSSV để đọc địa chỉ. Bản này giữ nguyên địa giới cũ/mới từ nguồn, chưa chuẩn hóa sang dữ liệu hành chính khác.
6. Nhập số sinh viên đang thấy trên eOffice vào ô đối chiếu (tùy chọn). Bấm **Bắt đầu kiểm chứng**.
7. Có thể chọn đọc toàn bộ địa chỉ; bỏ chọn chỉ lấy tối đa 3 hồ sơ mẫu. Các request được chạy tuần tự, không tải ồ ạt.
8. Đợi trạng thái kết thúc. **Đã đọc đủ** chỉ xác nhận đủ theo tổng của nguồn và phạm vi đã chọn; không tự chứng minh mọi trường dữ liệu đã đối chiếu độc lập.
9. Tải **Biên bản JSON**. Biên bản không kèm danh sách sinh viên, mật khẩu, token hoặc cookie.
10. Đăng xuất để đóng context eOffice trên worker và xóa cookie app.

Không dùng tài khoản không được phép cho app. Quyền xem dữ liệu trên app không vượt quyền tài khoản nguồn.

## 5. Biến môi trường

Tất cả biến dưới đây đều **server-only**, không thêm `NEXT_PUBLIC_`.

| Biến | Đặt ở đâu | Ý nghĩa |
| --- | --- | --- |
| `CONNECTOR_URL` | Web Next.js/Vercel | URL worker, local `http://127.0.0.1:4100`, từ xa phải HTTPS |
| `CONNECTOR_API_KEY` | Cả web và worker | Cùng một khóa ngẫu nhiên ít nhất 32 ký tự; chỉ dùng bảo vệ kênh nội bộ, không phải mật khẩu eOffice |
| `APP_ORIGIN` | Web | Domain chính xác của app gồm scheme, không có slash cuối. Ví dụ `https://app.example.com`; local `http://localhost:3000` |
| `WORKER_HOST` | Worker | Local `127.0.0.1`, container `0.0.0.0` |
| `WORKER_PORT` | Worker | Mặc định `4100`; chỉnh theo cổng service của hạ tầng nếu cần |
| `CHROMIUM_EXECUTABLE_PATH` | Worker/test, tùy chọn | Đường dẫn Chrome/Chromium thật; để trống dùng browser Playwright cài |

Khóa nội bộ có thể tạo bằng `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"`. Không đưa `.env.local` vào Git hoặc ZIP chia sẻ. URL và tài khoản eOffice không cấu hình trên Vercel: bản proof khóa nguồn EPU, tài khoản nhập trực tiếp trên màn hình.

Phiên app hết hạn sau 30 phút không có thao tác nguồn, tối đa 8 giờ từ khi tạo. Phiên eOffice có thể hết hạn sớm hơn. Không tự đăng nhập lại nền vì không lưu mật khẩu. Phiên chờ xác nhận thay thế hết hạn sau 2 phút.

## 6. Chạy production local

```bash
npm ci
npm run setup
npx playwright install chromium
npm run build
```

Mở hai terminal cùng thư mục:

```bash
# Terminal 1
npm run worker
```

```bash
# Terminal 2
npm run start
```

`next start` tự đọc `.env.local`; worker cũng đọc file này bằng Node `--env-file-if-exists`. Nếu chạy ở cổng/domain khác, sửa `APP_ORIGIN` để đúng URL người dùng mở.

## 7. Docker: chạy cả app trên một máy

Cần Docker Engine/Desktop và Docker Compose v2. Tạo `.env.local` bằng `npm run setup` trước (hoặc tự điền từ `.env.example` với khóa thật).

```bash
docker compose up --build -d
docker compose logs -f
```

Mở `http://localhost:3000`. Web chỉ publish cổng localhost; worker chỉ nằm trong mạng Compose. Chromium được cài trong image worker. Muốn đưa ra Internet cần reverse proxy HTTPS, domain, `APP_ORIGIN` đúng và cấu hình tài nguyên phù hợp. Source không tự mở domain hay gói dịch vụ trả phí.

```bash
docker compose down
```

Không mount persistent browser profile: không có file cookie/session production trên đĩa. Docker image/build chưa được chạy trong môi trường bàn giao, xem giới hạn trong `VALIDATION.md`.

## 8. GitHub và Vercel

Boss tự push và kết nối Vercel theo quy trình đã chọn. Chưa có push/deploy nào được thực hiện ở lần bàn giao này.

### Repo mới

Tạo repo GitHub trống trước. Chạy trong `UNIHUB`:

```bash
git init
git add .
git commit -m "UNIHUB V0.1.0 eOffice Connection Proof"
git branch -M main
git remote add origin https://github.com/YOUR_ACCOUNT/YOUR_REPO.git
git push -u origin main
```

### Repo đang có source

Đây là kiến trúc **mới từ đầu**, không chép đè thư mục bản UNIHUB V1.x cũ đang hoạt động rồi coi như nâng cấp tương thích. Nên dùng repo mới hoặc nhánh riêng để thử. Nếu dùng repo hiện có:

1. Clone/fetch repo, tạo nhánh mới từ remote hiện tại.
2. Sao lưu/commit công việc cũ; đưa source mới vào nhánh và kiểm tra diff, bao gồm các file cũ phải xóa có chủ ý.
3. Chạy kiểm tra, commit rồi push nhánh; dùng PR nếu cần.
4. Nếu Git báo `fetch first`, fetch/pull và xử lý xung đột; không force push để ghi đè remote.

### Deploy worker trước

Ở máy/VPS hoặc hạ tầng container mà Boss chọn:

```bash
docker build --target worker -t unihub-connector:0.1.0 .
```

Chạy image với `CONNECTOR_API_KEY`, `WORKER_HOST=0.0.0.0`, `WORKER_PORT` đúng cổng service; đặt sau HTTPS reverse proxy. Worker không phục vụ giao diện và không mở CORS công khai. `GET /health` cũng cần `Authorization: Bearer <key>`; cấu hình health check nội bộ có header nếu hạ tầng hỗ trợ. Không đưa key vào URL.

Worker giữ phiên trong RAM: **không scale nhiều replica hoặc cấu hình tự ngủ trong lúc dùng** ở bản proof. Nếu service cấp biến `PORT`, ánh xạ giá trị đó sang `WORKER_PORT` bằng cấu hình service. Không mở worker không có khóa.

### Import Vercel

1. Import repo/branch chứa source mới; Framework **Next.js**.
2. Root Directory là thư mục có `package.json` (`UNIHUB` nếu repo giữ thư mục bọc; `.` nếu chỉ push nội dung bên trong).
3. Node.js **24.x**, Install `npm ci`, Build `npm run build`; Output Directory để mặc định Next.js.
4. Khai báo `CONNECTOR_URL=https://<worker-domain>`, `CONNECTOR_API_KEY` giống worker, `APP_ORIGIN=https://<domain-app>`.
5. Deploy. Nếu chưa biết URL app trước deploy, lấy URL vừa cấp, cập nhật `APP_ORIGIN` và redeploy. Preview deployment cần origin riêng khớp URL preview.
6. Mở app; đăng nhập và nghiệm thu một lớp. Chỉ thấy UI build thành công chưa chứng minh worker/EPU hoạt động.

Các lần sau push vào branch được Vercel theo dõi sẽ kích hoạt deploy theo cài đặt project của Boss. ZIP này không tự tạo project Vercel hoặc kết nối GitHub.

**Chỉ deploy ZIP lên Vercel mà chưa có worker thì app sẽ báo chưa cấu hình/không kết nối được; không thể lấy dữ liệu.**

## 9. Kiểm tra và nghiệm thu

```bash
npm run typecheck
npm test
npm run build
npm run test:e2e
```

`npm test` có kiểm tra connector bằng Chromium với website fixture chạy localhost và dữ liệu giả. `test:e2e` cần build trước, chạy web production cổng 3100 và fixture worker cổng 4199. Không sử dụng tài khoản EPU thật trong test, không chạy test vào website trường.

Nếu cần Chrome có sẵn:

```bash
# Linux/macOS, thay đường dẫn bằng máy của bạn
CHROMIUM_EXECUTABLE_PATH=/path/to/chrome npm test
```

Windows PowerShell:

```powershell
$env:CHROMIUM_EXECUTABLE_PATH='C:\Program Files\Google\Chrome\Application\chrome.exe'
npm test
```

Tiêu chí nghiệm thu EPU thật nằm ở `ACCEPTANCE.md`. Không cần database/migration. Không có tài khoản/mật khẩu mẫu dùng được với EPU.

## 10. Lỗi thường gặp

| Mã/hiện tượng | Cách xử lý |
| --- | --- |
| `WORKER_NOT_CONFIGURED` | Chạy setup local, hoặc điền biến hạ tầng trên Vercel |
| `WORKER_UNREACHABLE` | Worker phải chạy liên tục; kiểm tra URL HTTPS, mạng và khóa giống nhau |
| `INVALID_ORIGIN` | Sửa `APP_ORIGIN` đúng domain, scheme và cổng, không thêm slash cuối; redeploy nếu trên Vercel |
| `BROWSER_UNAVAILABLE` | Cài browser + dependencies; kiểm tra `CHROMIUM_EXECUTABLE_PATH` nếu dùng Chrome sẵn |
| Xác nhận phiên khác | Người dùng tự chọn Đồng ý/Không đồng ý trên app; không cần cung cấp cookie |
| `LOGIN_REJECTED` | Kiểm tra tài khoản, mật khẩu tại nguồn; app không có tài khoản admin riêng |
| `LOGIN_NOT_CONFIRMED` | Chưa xác nhận được đăng nhập; kiểm tra thay đổi giao diện, lỗi website, SSO hoặc bước bổ sung |
| `INTERACTION_REQUIRED` / `SOURCE_CHALLENGE` | Bản này không giải CAPTCHA, OTP/SSO; cần mở rộng connector theo cơ chế thực tế, không tắt bảo vệ |
| `SESSION_EXPIRED` | Đăng nhập lại; restart worker sẽ mất phiên cũ |
| `PERMISSION_DENIED` | Nhờ đơn vị cấp đúng quyền tài khoản; app không thể cấp quyền thay eOffice |
| `DETAIL_TIMEOUT` / `SOURCE_TIMEOUT` | Chưa có kết quả hoàn chỉnh; kiểm tra nguồn, chạy lại trong phạm vi một lớp |
| `SOURCE_CHANGED` / `PAGE_STALLED` | Dừng và giữ trạng thái chưa đầy đủ; gửi mã lỗi cùng source mới nhất để điều chỉnh adapter |
| Không thấy lớp mong muốn | Danh mục do nguồn cung cấp; thử đúng khóa hoặc bỏ chọn khóa, tải lại danh mục. Không tự tạo lớp giả |
| Một số địa chỉ trống | Có thể bản ghi nguồn trống; mở chính hồ sơ đó trên eOffice để đối chiếu. App chỉ đọc, không điền thay |
| Proof chạm 500 bản ghi | Bản thử chưa phù hợp lớp/phạm vi lớn đó; không coi là đủ dữ liệu |

Không gửi mật khẩu, cookie hoặc ảnh có CCCD/địa chỉ cá nhân trong báo lỗi. Chỉ cần mã lỗi, bước thực hiện và biên bản JSON đã loại dữ liệu cá nhân.

## 11. Nâng cấp và quay lại

V0.1.0 không thay đổi database hoặc dữ liệu eOffice. Trước khi thay source, giữ ZIP/commit đang chạy và cấu hình hạ tầng riêng. Dừng worker, cập nhật source, build lại, restart rồi đăng nhập lại. Quay lại bằng ZIP/commit và worker image cũ; mọi phiên RAM sẽ bị xóa khi restart.

Phiên bản tiếp theo: **V0.2.0 — App Foundation & Authentication**. Chỉ triển khai tiếp sau khi kết nối EPU được nghiệm thu hoặc đã xác định rõ blocker nguồn. Gửi ZIP bản mới nhất và kết quả kiểm chứng để tiếp tục.

## Tài liệu kỹ thuật tham khảo

- https://playwright.dev/docs/library
- https://playwright.dev/docs/browsers
- https://playwright.dev/docs/docker
- https://nextjs.org/docs/app/api-reference/functions/cookies
- https://nextjs.org/docs/app/guides/self-hosting

Các tài liệu là nền tảng kỹ thuật; không phải bằng chứng eOffice cấp API chính thức cho app.
