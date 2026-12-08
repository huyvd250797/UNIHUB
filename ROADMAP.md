# UNIHUB — Roadmap

Phạm vi giai đoạn đầu: cổng dữ liệu nhiều đơn vị trên cùng domain, dashboard và Sinh viên. Các phân hệ khác là dự kiến, chưa triển khai.

| Phiên bản                                            | Trạng thái                                                  | Mục tiêu và phạm vi                                                                                                                | Điều kiện / phụ thuộc                                                                                          |
| ---------------------------------------------------- | ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| V1.0.0 — Dashboard & Student Foundation              | ✅ Baseline đã bàn giao                                     | Dashboard, tra cứu, hồ sơ, nhập/xuất Excel, theme, PC/mobile                                                                       | Source Boss gửi làm nền nâng cấp                                                                               |
| V1.1.0 — Secure Access & Multi-Institution Live Data | ✅ Source hoàn thiện; chờ cấu hình và nghiệm thu nguồn thật | Branding UNIHUB; Auth/RBAC; nhiều đơn vị; lưu nguồn API/PG/MSSQL/MySQL; mã hóa secret; mapping/kiểm tra; snapshot dữ liệu; nhật ký | Chạy migration; Supabase/env/SMTP; nguồn được cấp quyền và đường mạng. Vercel/EPU/DNTU thật chưa được xác minh |
| V1.1.1 — In-App Connection Configuration             | ✅ Source hoàn thiện                                        | Quản lý host API/database và mạng nội bộ trên app theo từng đơn vị; bỏ env host                                                    | Migration 002; thêm host cũ trên app sau nâng cấp                                                              |
| V1.1.2 — Website Sources & eOffice Student Connector | 🟡 Source đã xây; chờ nghiệm thu EPU thật                   | Nguồn Website, đường dẫn màn hình, form MVC/session, filter/paging tại nguồn, hồ sơ và Excel                                       | Migration 003; profile request và tài khoản đọc thực tế, đường mạng                                            |
| V1.1.3 — Simplified Sources & Filter Discovery Fix   | ✅ Source sửa lỗi; chờ nghiệm thu EPU thật                  | Bỏ cấp host, nhận diện filter theo bảng/request, trạng thái chờ mapping rõ ràng                                                    | Không migration mới; giữ quyền/khóa mã hóa và nguồn cũ                                                         |
| V1.2.0 — Advanced Student Search & Export            | ⚪ Dự kiến                                                  | AND/OR theo nhóm, nhiều giá trị, khoảng ngày/số, dán nhiều mã; quản lý mọi trường; xuất nhiều sheet cho dữ liệu một–nhiều          | Thiết kế nhất quán theo đơn vị, nguồn và quyền; đối chiếu file xuất với bộ lọc                                 |
| V1.3.0 — Student Analytics & Dashboard               | ⚪ Dự kiến                                                  | Trình tạo thống kê tùy chỉnh, nhóm/chỉ tiêu/biểu đồ; drill-down, xuất bảng tổng hợp                                                | Dùng dữ liệu thật và đếm sinh viên duy nhất; không lẫn phạm vi đơn vị                                          |
| V1.4.0 — Personal Reports & Workspace                | ⚪ Dự kiến                                                  | Lưu mẫu/bộ lọc/cột/thứ tự/cấu hình biểu đồ/dashboard theo người dùng và đơn vị                                                     | Lưu cấu hình lâu dài, kiểm tra quyền khi áp dụng; lấy dữ liệu hiện tại                                         |
| V1.5.0 — Background Export & History                 | ⚪ Dự kiến                                                  | Job xuất lớn bền vững, tiến trình, retry, storage, tải có quyền và hết hạn                                                         | Chọn worker/hàng đợi theo tải thực tế, không dựa vào một request hoặc tab mở                                   |
| V1.6.0 — Production Readiness & Module Expansion     | ⚪ Dự kiến                                                  | Tối ưu quy mô, vận hành và giám sát, hồi quy, cấu trúc mở rộng module                                                              | Kiểm tra trên môi trường production được cấp; kế hoạch sao lưu/khôi phục                                       |

## V1.1.0 — Tiêu chí nguồn và giới hạn

- Cấu hình và quyền tách theo UUID đơn vị; slug chỉ là đường dẫn. Chuyển EPU/DNTU không phải nhập lại kết nối.
- Supabase lưu cấu hình, thành viên và nhật ký; dữ liệu sinh viên lấy theo yêu cầu, không mặc định lưu bản sao ở Supabase.
- Hỗ trợ REST JSON với credential tĩnh và 3 adapter database; không tự hiểu URL đăng nhập bất kỳ, không scraping eOffice hoặc làm mới OAuth.
- Bản này đọc phân trang nguồn để tạo snapshot đầy đủ tối đa 20.000 hồ sơ. Bảng/dashboard lọc trong snapshot; chưa có UI truy vấn server từng trang cho tập dữ liệu không giới hạn.
- SQL adapter cần view một dòng/sinh viên, mã duy nhất và quyền chỉ đọc. Nguồn nội bộ cần đường kết nối được đơn vị cấp; Vercel không tự có mạng LAN.
- Lỗi nguồn phải báo rõ, không trả demo hoặc dữ liệu thiếu như kết quả thật.
- Nguồn minh họa nằm riêng `/demo-epu`, `/demo-dntu`, không lưu credential và không được dùng để bỏ qua quyền API.
- Dữ liệu một–nhiều, phân quyền từng lớp/cột, mẫu báo cáo và xuất nền chưa thuộc bản này.

## Đề xuất V1.2.0

Tập trung bộ lọc linh hoạt và xuất dữ liệu theo nhu cầu: nhóm điều kiện AND/OR; đa chọn khoa/lớp/địa phương; khoảng ngày/số; danh sách mã; quản lý/tìm cột; lưu cấu hình tạm trong workspace; xuất đúng phạm vi và xử lý quan hệ một–nhiều. Lưu mẫu dài hạn theo tài khoản giữ ở V1.4.0. Không tự bắt đầu V1.2.0 khi chưa được Boss yêu cầu.

## V1.1.2 — Phạm vi xác minh

Có luồng Website hoạt động với portal MVC thử nghiệm. Đã đọc login EPU công khai; chưa có hợp đồng request sau đăng nhập. Chỉ tự nhận diện khai báo Kendo đơn giản; trường hợp khác cần profile ánh xạ hoặc bổ sung adapter. Không cam kết URL + credentials tự hiểu mọi website. Nguồn Website tra cứu server từng trang; API/database giữ snapshot cũ. Endpoint chi tiết JSON là tùy chọn; HTML table/SSO/OTP/CAPTCHA/browser automation chưa tích hợp. Tiếp theo ưu tiên nghiệm thu EPU và hoàn thiện profile trước khi mở rộng bộ lọc V1.2.0.
