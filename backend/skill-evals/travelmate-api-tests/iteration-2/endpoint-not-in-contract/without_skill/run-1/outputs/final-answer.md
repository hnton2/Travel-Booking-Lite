Mình chưa viết test, vì endpoint này chưa tồn tại.

- `BookingsController` chỉ có `POST /bookings`, `GET /bookings/:id` và `POST /bookings/:id/cancel`. Không có `GET /bookings` nào.
- `docs/api-contract.md` liệt kê "Danh sách booking của một khách" ở mục **Cần nhóm chốt**, tức là chưa có trong API. Tài liệu ghi gợi ý `GET /bookings?guestEmail=`, nhưng nhóm chưa quyết định. Tài liệu cũng nói test e2e lấy contract làm chuẩn.

Nếu mình viết test ngay, nó sẽ trả 404 `NOT_FOUND`. Còn nếu mình tự suy ra hành vi để viết test, thì mình đang bịa contract.

Bạn muốn làm theo hướng nào?

1. **Làm cả endpoint và test (mình đề xuất).** Mình thêm `GET /bookings?guestEmail=` vào controller và service, rồi viết test e2e trong `test/bookings.e2e-spec.ts`, theo kiểu các test hiện có. Mình cũng cập nhật `docs/api-contract.md`. Cần bạn chốt vài điểm:
   - Chuẩn hóa email về chữ thường, khớp với cách lúc đặt phòng.
   - Thiếu `guestEmail` hoặc email sai định dạng thì trả 400 `VALIDATION_ERROR`.
   - Không có booking thì trả 200 với `{ items: [], total: 0 }`, giống `/hotels`.
   - Thứ tự sắp xếp (ví dụ mới nhất trước), và có `limit` hay không.
   - Có trả cả booking đã hủy không (mình nghĩ là có, kèm `status`).
2. **Chỉ viết test trước (TDD).** Test sẽ fail cho tới khi endpoint có. Mình vẫn cần bạn chốt các điểm trên.

Bạn chọn hướng nào, và các điểm trên làm theo gợi ý của mình được không?