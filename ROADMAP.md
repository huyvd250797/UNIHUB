# UNIHUB — Roadmap mới: app riêng kết nối eOffice

Roadmap đã chốt theo hướng mới từ đầu. Các source V1.x trước đó không được tính là đã hoàn thành các mốc này.

| Phiên bản | Mục tiêu/chức năng | Kỹ thuật & dữ liệu | Điều kiện hoàn thành | Trạng thái/phụ thuộc |
| --- | --- | --- | --- | --- |
| **V0.1.0 — eOffice Connection Proof** | Đăng nhập server, giữ phiên, một lớp, phân trang, địa chỉ | Worker Chromium; API cùng domain; context riêng; proof counts | Đối chiếu danh sách/số lượng/địa chỉ với EPU thật | **Source đã xây dựng; chờ nghiệm thu EPU thật** |
| V0.2.0 — App Foundation & Authentication | Khung đa phân hệ, đăng nhập/đăng xuất/phiên, giao diện theme & responsive hoàn chỉnh | Hoàn thiện auth/điều hướng dựa trên kết quả proof; quản lý phiên bền vững theo kiến trúc đã chọn | Quyền truy cập đúng theo tài khoản; auth xử lý ổn định trên hạ tầng triển khai | Dự kiến; sau khi V0.1.0 nghiệm thu |
| V0.3.0 — Student Search & Filters | Tìm nhanh, cơ sở/khóa/bậc/loại/khoa/ngành/lớp/trạng thái, sắp xếp | Ánh xạ đầy đủ bộ lọc và phụ thuộc danh mục nguồn | Kết quả khớp eOffice cùng điều kiện lọc | Chưa triển khai |
| V0.4.0 — Student Profiles & Addresses | Hồ sơ, địa chỉ, các loại địa chỉ và lọc địa phương | Hoàn thiện ánh xạ nguồn, xử lý trống/thay đổi địa giới có nguồn chứng minh | Mỗi trường rõ xuất xứ và không suy diễn giá trị thiếu | Chưa triển khai |
| V0.5.0 — Personalized Student Workspace | Chọn/ẩn/đổi cột, lưu bộ lọc/chế độ xem, ghim truy vấn | Lưu cấu hình theo người dùng, cách ly giữa người dùng | Mở lại đúng cấu hình riêng | Chưa triển khai |
| V0.6.0 — Student Dashboard & Statistics | Dashboard/biểu đồ theo khóa/khoa/ngành/lớp/trạng thái/giới tính/địa phương | Tổng hợp toàn bộ phạm vi, trạng thái đầy đủ và thời điểm dữ liệu | Không lấy một trang để coi là tổng thể | Chưa triển khai |
| V0.7.0 — Custom Reports & Excel Export | Chọn trường, mẫu báo cáo, xuất đủ phạm vi, tiến độ/hủy | Tác vụ xuất, kiểm tra đủ dòng, giữ mã SV và tiếng Việt | File khớp bộ lọc và phạm vi được cấp quyền | Chưa triển khai |
| V0.8.0 — Data Refresh & Reliability | Cập nhật, cache có thời hạn, mất mạng/phiên/giới hạn | Cơ chế tiếp tục/đọc lại; thời điểm dữ liệu; không giả thành công | Gián đoạn không làm kết quả thiếu được đánh dấu đủ | Chưa triển khai |
| V1.0.0 — Student Reporting Release | Hoàn thiện toàn bộ luồng, kiểm thử quyền/hiệu năng, bàn giao | Release preflight, tài liệu và nghiệm thu nguồn thật | Đăng nhập → tra cứu → hồ sơ → thống kê → xuất đã được nghiệm thu | Chưa triển khai |

Một số thành phần foundation/auth/theme được dựng sớm trong V0.1.0 để thử được luồng; không đồng nghĩa V0.2.0 hoàn thành.

## Phạm vi V0.1.0 thực hiện

- Web UI riêng và nguồn EPU cố định; đăng nhập bằng tài khoản trường.
- Worker hoạt động độc lập với phiên trình duyệt đã khảo sát; không extension, không lấy cookie thủ công.
- Xác nhận thay thế phiên do người dùng quyết định; các challenge khác dừng có thông báo.
- Danh mục, một lớp, trang đầu/kế tiếp và chi tiết địa chỉ.
- Kiểm chứng tuần tự nhiều trang, số lượng, trùng, chi tiết, giới hạn, hủy, JSON biên bản.
- Giữ phiên RAM và cách ly context, cookie app HttpOnly, khóa worker ở server, kiểm tra origin.

## V0.2.0 dự kiến

Sau nghiệm thu proof: tổ chức các route/màn hình rõ ràng, điều hướng phân hệ, khôi phục trạng thái phiên tốt hơn, UX xác thực và lỗi, chiến lược giữ phiên phù hợp hạ tầng thực tế; tiếp tục dùng tài khoản eOffice. Chưa mặc định thêm Supabase hoặc thay sang tài khoản app riêng.
