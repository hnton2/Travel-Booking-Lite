Mình chưa viết test vì endpoint này chưa tồn tại, nên không có hành vi nào để test.

- `src/bookings/bookings.controller.ts` chỉ có `POST /bookings`, `GET /bookings/:id` và `POST /bookings/:id/cancel`. Không có `GET /bookings` nào.
- `docs/api-contract.md` ghi rõ mục này nằm trong phần "Cần nhóm chốt", tức chưa có trong API. Nó chỉ nêu `GET /bookings?guestEmail=` làm ví dụ cho tình huống AI ở tuần 3. File này cũng là chuẩn mà test e2e bám theo.

Nếu mình viết test ngay bây giờ, mình sẽ phải tự đoán response, và test sẽ fail vì route chưa có. Hiện `GET /api/bookings?guestEmail=x` còn rơi vào `NOT_FOUND` 404.

Có hai hướng, bạn chọn giúp mình:

1. **Làm cả endpoint rồi viết test.** Mình thêm route, service, DTO query và cập nhật `docs/api-contract.md`. Sau đó mình viết e2e trong `test/bookings.e2e-spec.ts` theo cùng kiểu các test hiện có.
2. **Chỉ viết test trước (TDD).** Test sẽ fail cho đến khi endpoint được làm. Cách này vẫn cần bạn chốt contract.

Dù chọn hướng nào, mình cần bạn chốt vài điểm trước:
- **Response:** là mảng thuần `[...]` hay dạng `{ items, total }` như `/hotels`?
- **Thứ tự:** mới nhất trước hay theo mã booking?
- **Email:** so khớp không phân biệt hoa thường (server đang lưu email dạng chữ thường)?
- **Thiếu hoặc sai `guestEmail`:** trả `VALIDATION_ERROR` 400, hay trả toàn bộ booking?
- **Booking đã hủy:** có nằm trong danh sách không?
- **Không có booking nào khớp:** trả 200 với danh sách rỗng?

Nếu bạn nói "làm theo đề xuất của bạn", mình sẽ chọn: `{ items, total }`, mới nhất trước, email không phân biệt hoa thường, thiếu hoặc sai email thì 400, có cả booking đã hủy, và không khớp thì 200 rỗng.