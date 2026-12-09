# Validation — UNIHUB V0.1.0

Ngày kiểm tra: 08/12/2026 (Asia/Bangkok).

## Kết quả đã chạy

| Kiểm tra | Kết quả |
| --- | --- |
| `npm ci` / dependency lock | **PASS** với lockfile cuối; cài lại sạch trước release preflight |
| `npm run typecheck` và TypeScript trong production build | Đã qua ở build cuối |
| `npm run build` | **PASS**, Next.js 16.5.1; trang `/`, icon và API `/api/connector/[...path]` |
| `CHROMIUM_EXECUTABLE_PATH=/tmp/chromium npm test` | **20/20 PASS**, không skip |
| `CHROMIUM_EXECUTABLE_PATH=/tmp/chromium npm run test:e2e` | **5/5 PASS**, chạy trên web production `next start` |
| `npm audit --omit=dev --audit-level=high` | **PASS**, 0 vulnerabilities với dependency cuối |
| Quan sát UI | Đã xem ảnh test desktop light 1440px và mobile dark 390px; test kiểm tra không tràn ngang |

### Phạm vi test

- Connector chạy bằng browser server vào **website fixture localhost**: đăng nhập, danh mục, chọn lớp, 2 trang dữ liệu, ghép họ tên Unicode, đọc địa chỉ sau khi dữ liệu tải bất đồng bộ, hủy/chấp nhận phiên trùng có thao tác chủ động.
- Đăng nhập bị từ chối, nguồn không chuyển trang, thay đổi cấu trúc địa chỉ và phiên nguồn hết hạn không được báo thành công.
- Proof: đầy đủ, trùng ID/MSSV, tổng nguồn thay đổi, lệch số đối chiếu nhập tay, giới hạn bản ghi, hủy, lỗi chi tiết không bị biến thành địa chỉ trống.
- Worker thật: yêu cầu khóa nội bộ, từ chối khóa sai/Unicode, session giả, input sai; không echo secret.
- Phiên: ID riêng, thứ tự tác vụ, hàng đợi không kẹt sau lỗi, hết hạn/đóng.
- UI + proxy thật, worker fixture: đăng nhập/đăng xuất, cookie HttpOnly/SameSite, không lộ token session/pending trong JSON, tra cứu/chi tiết/phân trang/proof, xác nhận phiên cả hai lựa chọn, khôi phục proof đang chạy sau reload, desktop/mobile/theme, chặn origin lạ và endpoint tùy ý.

Fixture dùng tên/mã/địa chỉ giả hoàn toàn. Không dùng dữ liệu sinh viên thật hoặc credential EPU trong source/tests/ZIP.

## Chưa xác minh

1. **Chưa đăng nhập từ worker độc lập vào EPU bằng tài khoản thật**. Phiên eOffice mà người dùng đã đăng nhập trong công cụ khảo sát là phiên khác, không được chuyển cookie/credential vào worker.
2. Chưa đối chiếu một lớp thật, mọi trang và địa chỉ từ worker với eOffice. Màn hình thật đã được khảo sát để xác định form, select ID, bảng, phân trang, hàng chi tiết và cấu trúc địa chỉ; điều đó chưa đủ để chứng nhận connector live.
3. Chưa build/chạy Docker image do môi trường này không có Docker CLI/daemon; file cấu hình đã được bàn giao để dựng ở hạ tầng đích.
4. Chưa push GitHub hoặc deploy Vercel/worker theo lựa chọn Boss tự thực hiện.
5. Chưa load test nhiều tài khoản hoặc nghiệm thu CAPTCHA/OTP/SSO. Các trường hợp này có thể cần connector bổ sung.

## Môi trường và trở ngại đã xử lý

- Node.js 24.22.3. Playwright 1.65.2. tsx 4.23.15 / esbuild 0.28.2 (đã cập nhật dependency có bản vá trước preflight cuối).
- Tải browser mặc định của Playwright (Chromium 159) trong môi trường này bị HTTP 403 từ máy chủ tải. Không bỏ test: đã chạy các ca browser bằng binary Chromium **143.0.7499.0** có sẵn tại `/tmp/chromium`. Binary này **không được đóng gói vào ZIP**. Máy Boss cài browser tương ứng qua Playwright hoặc dùng Chrome sẵn; cần nghiệm thu ở môi trường đó.
- Khởi động Next với wildcard hostname trong môi trường kiểm tra ban đầu gặp lỗi `uv_interface_addresses`; suite UI được cấu hình bind `127.0.0.1` và đã chạy xong. Không tắt hoặc skip các ca test.
- Test ban đầu phát hiện race khi login chuyển trang; đã sửa xử lý quan sát DOM trong lúc navigation. Kiểm tra nguồn thật cũng cho thấy title và value nằm chung trong label địa chỉ; parser đã tách title từ thẻ `b`. Các ca tương ứng đã qua.
- TypeScript từng chặn build vì narrowing trạng thái proof sau thao tác async; đã sửa và build cuối qua.

## Kết luận bàn giao

**Source và build đã qua kiểm tra; V0.1.0 đang chờ nghiệm thu kết nối EPU thật.** Không nâng trạng thái roadmap thành “đã nghiệm thu” chỉ từ test fixture hoặc UI render thành công. Checklist thực tế: `ACCEPTANCE.md`.
