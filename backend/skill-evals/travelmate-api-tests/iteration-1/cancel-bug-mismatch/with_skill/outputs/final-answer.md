Tôi đã viết e2e test cho `POST /bookings/:id/cancel` trong `test/bookings.e2e-spec.ts`. 6 trong 9 case pass và 3 case fail, vì API hủy booking sai so với contract.

**Tests**: `test/bookings.e2e-spec.ts`, 9 case. Tôi chạy hai lần và cả hai lần đều ra 6 pass, 3 fail.

**Coverage** (dòng "Lỗi:" của endpoint cancel đã đủ, `contract-coverage.mjs` ghi `BOOKING_NOT_FOUND` và `BOOKING_ALREADY_CANCELLED` là có assert):
- Hủy thành công: 200, so khớp toàn bộ body bằng `toEqual`, `status` là `CANCELLED`, `cancelledAt` có giá trị → pass.
- `GET /bookings/:id` sau khi hủy trả đúng booking đã hủy → pass.
- Id không tồn tại (`BK-999`): `BOOKING_NOT_FOUND`, 404 → pass.
- Hủy booking này không đổi booking khác → pass.
- Gửi lại request tạo với cùng `Idempotency-Key` sau khi hủy thì nhận `CANCELLED` → pass.
- Sai method (`GET .../cancel`): `NOT_FOUND`, 404 → pass.
- Hủy lần hai: `BOOKING_ALREADY_CANCELLED`, 409 → **fail**.
- Hủy `BK-105` (seed đã hủy sẵn): 409 → **fail**.
- Hai lệnh hủy cùng lúc, một lệnh 200 và một lệnh 409 → **fail**.

**Contract mismatches**:
- Contract nói hủy một booking đã hủy trả 409 `BOOKING_ALREADY_CANCELLED`. API trả 200 kèm booking cũ.
- Hai lệnh hủy cùng lúc phải ra một 200 và một 409. API trả 200 cho cả hai.
- Lỗi nằm ở `cancel()` trong `src/bookings/bookings.service.ts:80`. Khi update không khớp dòng nào, hàm trả `findOne(id)` thay vì phân biệt "không tồn tại" với "đã hủy". Việc `BK-105` trả 200 cũng là hậu quả của lỗi này.
- Tôi giữ test bám contract và không sửa `src/`. Sửa API hay sửa contract là việc của nhóm.

**Not covered**:
- Các mã lỗi của `POST /bookings` (`VALIDATION_ERROR`, `INVALID_STAY_DATES`, `IDEMPOTENCY_KEY_REQUIRED`, `IDEMPOTENCY_KEY_REUSED`, `HOTEL_NOT_FOUND`) chưa có test. Bạn chỉ nhờ phần hủy, nhưng tôi có thể viết thêm.
- Hủy sau ngày nhận phòng không được test, vì contract ghi mục này chưa chốt.

Test chạy trên Supabase local, dùng email riêng và ngày lưu trú năm 2099. Các booking test tạo ra được xóa trong `afterAll`, và không động tới `BK-101` đến `BK-105`.