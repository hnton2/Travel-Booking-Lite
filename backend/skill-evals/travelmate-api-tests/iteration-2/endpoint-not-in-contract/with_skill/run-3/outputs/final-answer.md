Mình dừng lại ở bước 1 của quy trình: endpoint này **chưa có trong contract**, nên mình chưa viết test.

`docs/api-contract.md` chỉ có 5 endpoint (`GET /hotels`, `GET /hotels/{id}`, `POST /bookings`, `GET /bookings/{id}`, `POST /bookings/{id}/cancel`) cộng `GET /health`. Mục "Cần nhóm chốt" (dòng 207) ghi rõ:

> **Danh sách booking của một khách.** Hiện chỉ xem được từng booking theo mã. Tình huống 2 ở tuần 3 cần AI tìm được "booking Đà Nẵng của tôi", ví dụ bằng `GET /bookings?guestEmail=`.

Đây mới là đề xuất ("ví dụ bằng"), nhóm chưa chốt gì. Contract chưa nói về các điểm sau:
- Đường dẫn: có `/api` hay không, và tên query param.
- Dạng body trả về: mảng trần hay có phân trang/`limit`.
- Email viết hoa/thường: `POST` đổi email về chữ thường, nhưng contract chưa nói `GET` có làm vậy không.
- Khi thiếu email hoặc email sai định dạng: mã `VALIDATION_ERROR` hay danh sách rỗng.
- Booking đã `CANCELLED`: có nằm trong danh sách không.
- Thứ tự sắp xếp.
- Có lọc theo thành phố hay không ("booking Đà Nẵng của tôi").
- Vì chưa có đăng nhập, ai cũng liệt kê được booking của người khác theo email. Đây là vấn đề riêng tư mà nhóm cần cân nhắc.

Nếu mình tự đoán các điểm này, test sẽ fail hoặc khóa cứng một hành vi nhóm chưa quyết. Mình cũng không thêm endpoint vào `src/` để test pass.

**Bước tiếp theo, bạn chọn một:**
1. Bạn hoặc nhóm bổ sung mục `GET /bookings?guestEmail=` vào contract, gồm path, response, lỗi và các quy tắc ở trên. Sau đó mình viết test e2e bám đúng contract.
2. Bạn trả lời nhanh các điểm trên. Mình sẽ soạn đoạn contract để bạn duyệt, rồi viết test sau khi bạn chốt.

Bạn muốn đi theo hướng nào?