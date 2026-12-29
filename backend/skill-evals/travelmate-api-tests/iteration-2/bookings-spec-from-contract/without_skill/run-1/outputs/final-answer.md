Mình đã viết lại `test/bookings.e2e-spec.ts`, gồm 63 test cho ba API booking, bám theo `docs/api-contract.md`. Cả bộ e2e chạy xanh (87 test, tính cả hotels và mcp), `tsc` không báo lỗi. Mình chưa chạy được `oxlint`, vì lệnh đó cần bạn duyệt quyền.

**`POST /bookings`**
- Đặt thành công trả 201 đúng dạng Booking, kể cả `nights`, `totalPrice`, `cancelledAt: null` và `createdAt` theo ISO UTC.
- Tên bị trim, email đổi về chữ thường, `checkIn` bằng hôm nay (giờ Việt Nam) vẫn được chấp nhận.
- Idempotency-Key:
  - Gửi lại cùng key và cùng nội dung thì nhận lại đúng booking cũ.
  - 5 request song song cùng key chỉ tạo một booking.
  - Gửi lại sau khi hủy thì nhận `CANCELLED`.
  - Cùng key nhưng khác một trong 5 field thì trả 422 `IDEMPOTENCY_KEY_REUSED`.
  - Thiếu header trả 400 `IDEMPOTENCY_KEY_REQUIRED`. Key có khoảng trắng hoặc dài hơn 255 ký tự trả `VALIDATION_ERROR`.
- `VALIDATION_ERROR` (kèm `details`) khi thiếu field, có field lạ (kể cả giá), sai định dạng hoặc ngày không có thật (`2027-02-30`), tên rỗng hoặc quá 100 ký tự, email sai.
- `BAD_REQUEST` khi body không phải JSON hợp lệ.
- `INVALID_STAY_DATES` khi `checkIn` ở quá khứ, hoặc `checkOut` bằng hay trước `checkIn`. Trường hợp sai cả hai thì `details` có 2 dòng.
- `HOTEL_NOT_FOUND` khi mã khách sạn không có.

**`GET /bookings/{id}`**
- Xem booking seed `BK-101` đúng dạng Booking, đọc cả `BK-105` (đã hủy, có `cancelledAt`), và kiểm tra `nights` bằng `checkOut` trừ `checkIn`.
- Kết quả GET khớp đúng với kết quả POST trả về.
- Mã không có trả 404 `BOOKING_NOT_FOUND`.

**`POST /bookings/{id}/cancel`**
- Hủy không cần body, trả 200 với `status: CANCELLED` và các field khác giữ nguyên. GET sau đó thấy cùng kết quả.
- Hủy lần hai trả 409 `BOOKING_ALREADY_CANCELLED` và không ghi đè `cancelledAt`. Hủy `BK-105` cũng trả 409.
- Hai lệnh hủy song song thì một lệnh nhận 200, lệnh kia nhận 409.
- Mã không có trả 404 `BOOKING_NOT_FOUND`. `GET` vào `/bookings/x/cancel` trả `NOT_FOUND`.

Một số điểm bạn nên biết:
- **Dữ liệu seed:** test chỉ hủy booking do chính nó tạo, không đụng `BK-101` đến `BK-105`. Ngày tính theo giờ Việt Nam từ ngày hôm nay, nên không bị lỗi khi qua ngày.
- **Dữ liệu còn lại sau test:** booking test tạo vẫn nằm trong DB local. Chạy `npm run db:reset` để dọn.
- **Chưa kiểm tra:** thứ tự báo lỗi khi vừa thiếu key vừa sai body, vì contract không nói rõ.
- **Chưa commit:** mình chưa commit gì.