Mình đã viết lại `test/bookings.e2e-spec.ts` (43 case) cho đặt phòng, xem và hủy booking. Test chạy hai lần với kết quả giống nhau: 41 case pass, 2 case fail vì API lệch contract.

**Tests**: `test/bookings.e2e-spec.ts`, 43 case, chạy hai lần: 41 pass, 2 fail, cả hai lần giống nhau và đều là lệch contract (xem bên dưới).

**Coverage** (script `contract-coverage.mjs` báo mọi mã lỗi của contract đều đã được assert):
- `POST /bookings`
  - Thành công: body đầy đủ theo `toEqual`, tên được trim, email về chữ thường, đặt một đêm, tên đúng 100 ký tự.
  - `VALIDATION_ERROR`: thiếu từng field, field lạ (có cả giá), sai kiểu, email sai, tên rỗng hoặc dài 101 ký tự, sai định dạng ngày, ngày không tồn tại, và `Idempotency-Key` sai định dạng.
  - `INVALID_STAY_DATES`: check-in trong quá khứ, check-out trùng hoặc trước check-in (có kiểm tra `details`).
  - Các lỗi còn lại: `IDEMPOTENCY_KEY_REQUIRED`, `BAD_REQUEST` (body không phải JSON), `HOTEL_NOT_FOUND`.
  - `Idempotency-Key`: đủ bốn dòng của bảng contract, gửi lại sau khi hủy nhận `CANCELLED`, và 5 request đồng thời cùng key chỉ tạo một booking.
- `GET /bookings/{id}`: booking vừa tạo, `BK-101` (CONFIRMED), `BK-105` (CANCELLED có `cancelledAt`), `BOOKING_NOT_FOUND`.
- `POST /bookings/{id}/cancel`: hủy thành công (200), GET sau đó thấy `CANCELLED`, hủy lần hai nhận 409, `BOOKING_NOT_FOUND`, hai lệnh hủy đồng thời nhận một 200 và một 409.
- `NOT_FOUND`: sai method và sai đường dẫn.

Test không đụng tới `BK-101` đến `BK-105`. Booking test tạo dùng email riêng và ngày năm 2099, và `afterAll` xóa chúng.

**Contract mismatches**:
- Contract nói `details` có ở mọi `VALIDATION_ERROR`, nhưng khi `Idempotency-Key` có khoảng trắng hoặc dài hơn 255 ký tự, API trả `VALIDATION_ERROR` mà không có `details`. Hai case này vẫn assert theo contract và đang fail ở `rejects an Idempotency-Key with whitespace` và `...longer than 255 characters`. Mình không sửa `src/` và không nới test. Nhóm cần quyết định sửa API hoặc sửa contract.

**Not covered**:
- `INTERNAL_ERROR`: không tạo được trên stack local đang chạy bình thường.
- Mọi mục trong "Cần nhóm chốt" (phòng trống, đăng nhập, danh sách booking theo khách, chặn hủy sau ngày nhận phòng): contract chưa có nên mình không viết test.
- Cận "check-in đúng hôm nay": giờ Việt Nam đổi theo ngày chạy test, nên mình chỉ test ngày quá khứ cố định.

Dự án không có thư mục `backend/` như skill giả định, nên mình dùng các đường dẫn tính từ gốc repo.