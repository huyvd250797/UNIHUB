# Nghiệm thu EPU thật — V0.1.0

**Trạng thái trước bàn giao: chưa nghiệm thu từ worker độc lập.**

Không ghi tài khoản, mật khẩu, cookie, CCCD hoặc địa chỉ cá nhân vào tài liệu này. Biên bản JSON của app chỉ chứa số liệu.

| Bước | Kết quả cần đạt | Đã kiểm tra nguồn thật? |
| --- | --- | --- |
| Khởi động worker và web | Có Chromium và worker reachable | Chờ Boss chạy trên hạ tầng đích |
| Đăng nhập | App dùng tài khoản eOffice, vào màn hình sinh viên bằng context server mới | Chưa |
| Phiên trùng thiết bị | App hỏi; Không đồng ý không ngắt phiên khác; Đồng ý chỉ chạy sau thao tác của người dùng | Chưa |
| Danh mục | Lớp và khóa đọc từ đúng phạm vi nguồn | Chưa |
| Truy vấn một lớp | Chọn một lớp có ít nhất 2 trang, tổng đúng eOffice | Chưa |
| Trang kế tiếp | Không lặp MSSV, đủ các trang, số đọc = tổng | Chưa |
| Địa chỉ | Đối chiếu tối thiểu 3 hồ sơ, có hồ sơ đầy đủ và hồ sơ trống nếu nguồn có | Chưa |
| Loại địa chỉ | Thường trú/liên lạc/tạm trú không trộn lẫn | Chưa |
| Phiên hết hạn | Báo đăng nhập lại, không giữ kết quả cũ như dữ liệu mới | Chưa |
| Đăng xuất | Đóng context và không truy vấn tiếp bằng cookie cũ | Chưa |

Nếu đồng ý thay thế phiên có thể làm phiên khảo sát/thiết bị khác mất hiệu lực. Người dùng tự quyết định; connector không tự chọn.

Chỉ chuyển V0.1.0 sang “Đã nghiệm thu” sau khi đủ bằng chứng trên. Có thể bàn giao source/build trước nhưng phải giữ rõ trạng thái chưa kiểm chứng live.
