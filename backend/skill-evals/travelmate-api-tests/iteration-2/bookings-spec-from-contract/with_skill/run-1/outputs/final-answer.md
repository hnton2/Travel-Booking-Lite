Mình đã viết lại `test/bookings.e2e-spec.ts` cho 3 API đặt phòng, xem và hủy booking. Cả 47 test đều pass, chạy hai lần liên tiếp trên Supabase local.

**Tests**: `test/bookings.e2e-spec.ts`, 47 cases, chạy 2 lần, đều pass. Một case ban đầu fail vì lỗi của test: Node không cho gửi header có ký tự không phải ASCII. Mình đã bỏ case đó.

**Coverage** (theo `docs/api-contract.md`):
- **`POST /bookings`**
  - Thành công: kiểm tra đủ body bằng `toEqual`, gồm giá chốt, `nights` và `totalPrice`.
  - Chuẩn hóa: bỏ khoảng trắng hai đầu `guestName`, đổi `guestEmail` về chữ thường.
  - Biên: `guestName` 1 và 100 ký tự, ở ngay giới hạn thì được, 101 ký tự thì bị từ chối; ở nhà trọ 1 đêm; check-in là hôm nay theo giờ VN.
  - `VALIDATION_ERROR`: thiếu từng field, sai kiểu hoặc định dạng, ngày không có thật (`2099-02-30`), field lạ như `totalPrice`, `Idempotency-Key` có khoảng trắng hoặc dài hơn 255 ký tự.
  - Các lỗi khác: `INVALID_STAY_DATES` (check-in quá khứ, check-out bằng hoặc trước check-in, có `details`), `HOTEL_NOT_FOUND`, `BAD_REQUEST` (body JSON hỏng).
- **Idempotency-Key**: đủ 4 dòng trong bảng.
  - Thiếu key thì trả `IDEMPOTENCY_KEY_REQUIRED`.
  - Key mới thì tạo booking mới.
  - Gửi lại cùng key và cùng nội dung thì nhận lại đúng booking cũ (kiểm tra cả trong DB chỉ có 1 dòng).
  - Cùng key nhưng nội dung khác (khác khách sạn, ngày hoặc tên) thì trả `IDEMPOTENCY_KEY_REUSED` 422.
  - 5 request song song cùng key chỉ tạo 1 booking.
  - Gửi lại key của booking đã hủy thì nhận về `CANCELLED`.
- **`GET /bookings/{id}`**: booking vừa tạo, `BK-101` (đủ shape), `BK-105` (đã hủy, có `cancelledAt`), `BOOKING_NOT_FOUND` với `BK-999`, và `NOT_FOUND` khi sai method.
- **`POST /bookings/{id}/cancel`**
  - Hủy thành công trả 200 và có `cancelledAt`; đọc lại vẫn thấy trạng thái đã hủy.
  - Hủy lần hai trả 409 `BOOKING_ALREADY_CANCELLED`.
  - Hủy `BK-105` trả 409; `BK-999` trả `BOOKING_NOT_FOUND`.
  - Hai lệnh hủy song song thì một lệnh nhận 200, một lệnh nhận 409.

Script coverage báo mọi mã lỗi của 3 endpoint này đều đã được assert.

**Contract mismatches**: không có.

**Not covered**:
- `INTERNAL_ERROR`: không tạo ra được khi stack local đang chạy bình thường.
- Mục "Cần nhóm chốt" như phòng trống, danh sách booking theo khách, chặn hủy sau ngày nhận phòng: contract chưa có, nên mình không viết test.
- Mã khách sạn không tồn tại dạng khác, ví dụ id sai định dạng: contract không nói rõ nên mình không assert.

Các booking test tạo ra dùng một email riêng và được xóa trong `afterAll`. Mình không đụng tới `BK-101` đến `BK-105`. Mình chưa commit gì; file mới đang nằm trong working tree.