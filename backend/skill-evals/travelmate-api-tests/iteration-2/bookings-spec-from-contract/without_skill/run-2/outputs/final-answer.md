Mình đã viết lại `test/bookings.e2e-spec.ts` với 61 test cho 3 API booking, bám theo `docs/api-contract.md`. Chạy `npm run test:e2e` thì cả 3 file đều pass (85 test, gồm cả hotels và mcp). Lint sạch, chưa commit.

**Các nhóm test:**
- **`POST /bookings`**
  - Dạng response đầy đủ (201).
  - `nights` và `totalPrice` do server tính, `guestName` bị trim và `guestEmail` đổi về chữ thường.
  - Check-in hôm nay vẫn được, tên đúng 100 ký tự vẫn được.
  - Booking vừa tạo đọc lại bằng GET ra đúng nội dung.
- **Idempotency-Key**
  - Gửi lại cùng key và cùng nội dung thì nhận lại booking cũ.
  - Booking đã hủy thì gửi lại nhận về `CANCELLED`.
  - Đổi từng field (5 field) thì nhận `IDEMPOTENCY_KEY_REUSED` (422).
  - 5 request song song cùng key chỉ ra một booking.
  - Thiếu header thì `IDEMPOTENCY_KEY_REQUIRED`. Key có khoảng trắng hoặc dài hơn 255 ký tự thì `VALIDATION_ERROR`.
- **Lỗi validation**
  - `VALIDATION_ERROR` khi thiếu field, sai kiểu, sai định dạng, ngày không có thật, tên rỗng hoặc dài quá, email sai, hoặc có field lạ như `totalPrice`.
  - `BAD_REQUEST` khi body không phải JSON hợp lệ.
  - `INVALID_STAY_DATES` khi check-in trước hôm nay hoặc check-out không sau check-in. Hai lỗi cùng lúc thì `details` có 2 dòng.
  - `HOTEL_NOT_FOUND` khi mã khách sạn không có.
- **`GET /bookings/{id}`**: đọc booking seed (`BK-101`, và `BK-105` đã hủy), kiểm tra giá chốt lúc đặt, và `BOOKING_NOT_FOUND`.
- **`POST /bookings/{id}/cancel`**
  - Hủy thành công (200) và các field khác giữ nguyên.
  - GET sau đó thấy `CANCELLED`.
  - Hủy lần hai, hoặc hủy booking seed đã hủy, thì `BOOKING_ALREADY_CANCELLED` (409).
  - Hai lệnh hủy song song thì một lệnh 200 và một lệnh 409.
  - Mã không có thì `BOOKING_NOT_FOUND`.
- **Route ngoài contract**: `DELETE` và `PUT /bookings/{id}`, hoặc `GET /bookings/{id}/cancel`, trả `NOT_FOUND`.

**Điểm cần lưu ý:**
- Ngày trong test tính từ "hôm nay" theo giờ Việt Nam, nên test không hỏng khi ngày trôi qua.
- Test chỉ đọc booking seed, mọi thao tác ghi hay hủy đều làm trên booking tự tạo. Vì vậy chạy lại nhiều lần vẫn được, nhưng mỗi lần chạy sẽ để lại booking mới trong DB local.
- Mình bỏ case key chứa ký tự non-ASCII, vì Node từ chối gửi header đó từ phía client nên không test được qua supertest.