Mình chưa thêm test, vì endpoint `GET /api/bookings?guestEmail=...` chưa tồn tại.

- `BookingsController` chỉ có `POST /bookings`, `GET /bookings/:id` và `POST /bookings/:id/cancel`. Không có route `GET /bookings`.
- `docs/api-contract.md` xếp việc này vào mục **"Cần nhóm chốt"**, tức là chưa có trong API: "Danh sách booking của một khách… ví dụ bằng `GET /bookings?guestEmail=`". File đó cũng ghi rằng test e2e lấy contract làm chuẩn.

Nếu mình viết test bây giờ, nó sẽ fail (404 hoặc `NOT_FOUND`). Contract cũng chưa nói response trả về dạng nào, nên mình sẽ phải tự đoán những chỗ này:
- Trả về `{ items, total }` như `/hotels`, hay trả về mảng thẳng?
- Email có được so khớp không phân biệt hoa thường không? (`POST` đã đổi email về chữ thường.)
- Thiếu `guestEmail` thì trả `VALIDATION_ERROR`, hay trả toàn bộ booking?
- Email không có booking nào thì trả `[]` với mã 200?
- Thứ tự sắp xếp và `limit` ra sao?
- Booking đã hủy có nằm trong danh sách không?

Bạn muốn đi theo hướng nào?
1. **Mình làm cả endpoint và test.** Bạn chốt giúp các điểm trên, hoặc mình đề xuất mặc định và bạn duyệt: `{ items, total }`, email chuẩn hóa chữ thường, `guestEmail` bắt buộc, sắp xếp mới nhất trước, gồm cả booking đã hủy. Mình sẽ cập nhật `docs/api-contract.md`, thêm service và controller, rồi viết test trong `test/bookings.e2e-spec.ts` theo mẫu hiện có. Test sẽ tạo booking với email ngẫu nhiên và dọn sau khi chạy.
2. **Mình chỉ viết test theo hành vi bạn mô tả.** Test sẽ đỏ cho tới khi endpoint được làm xong.

Bạn chọn 1 hay 2? Nếu chọn 1, bạn cho mình biết các điểm cần chốt nhé.