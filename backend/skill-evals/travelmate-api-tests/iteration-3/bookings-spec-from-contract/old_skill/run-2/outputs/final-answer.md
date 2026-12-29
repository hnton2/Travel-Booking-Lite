Mình đã viết lại `test/bookings.e2e-spec.ts` theo `docs/api-contract.md`, cho 3 API đặt, xem và hủy booking. Cả 48 test đều pass trên Supabase local.

- [x] 1. Đọc contract
- [x] 2. Liệt kê case
- [x] 3. Viết spec
- [x] 4. Chạy ít nhất hai lần
- [x] 5. Kiểm tra coverage
- [x] 6. Báo cáo

**Tests**: `test/bookings.e2e-spec.ts`, 48 case. Pass cả hai lần chạy liên tiếp, và pass thêm một lần sau khi format bằng Prettier.

**Coverage**: script báo mọi mã lỗi của 3 endpoint này đều đã được assert.

| Mục trong contract | Test |
| --- | --- |
| Đặt phòng thành công, server tự tính `nights` và giá | `creates a booking with nights and price…` |
| Bỏ khoảng trắng ở tên, đổi email về chữ thường | `trims guestName and lowercases guestEmail` |
| Tên 1–100 ký tự | `accepts a guestName of %i characters`, các case tên rỗng và 101 ký tự |
| Nhận phòng hôm nay theo giờ Việt Nam | `accepts check-in today…` |
| `INVALID_STAY_DATES` | `answers INVALID_STAY_DATES for %s` |
| `VALIDATION_ERROR` (thiếu field, sai kiểu, field lạ, ngày không có thật) | `answers VALIDATION_ERROR for %s` |
| `BAD_REQUEST`, `HOTEL_NOT_FOUND` | hai test cùng tên mã lỗi |
| Thiếu key, key 255/256 ký tự, key có dấu cách hoặc ký tự ngoài ASCII | nhóm `Idempotency-Key` |
| Gửi lại cùng key, kể cả sau khi đã hủy | `returns the first booking…`, `returns the current state…` |
| `IDEMPOTENCY_KEY_REUSED` khi đổi từng field | `answers IDEMPOTENCY_KEY_REUSED when %s differs` |
| Nhiều request cùng key cùng lúc | `creates only one booking…` |
| Xem booking, kể cả booking đã hủy; `BOOKING_NOT_FOUND` | nhóm `GET /bookings/{id}` |
| Hủy, hủy lần hai, hai lệnh hủy cùng lúc, mã không tồn tại | nhóm `POST /bookings/{id}/cancel` |

**Chỗ API lệch contract**: không phát hiện chỗ nào.

**Chưa cover**:
- **`INTERNAL_ERROR`:** không tạo được lỗi này khi stack đang chạy bình thường.
- **Giá đã chốt không đổi khi khách sạn đổi giá:** muốn test phải sửa dữ liệu khách sạn dùng chung, nên mình không làm.
- **Lint:** mình chưa chạy được `oxlint` vì lệnh cần được cấp quyền.

**Lưu ý**:
- Các test "hôm nay" và "hôm qua" tính ngày lúc chạy, nên có thể fail nếu chạy đúng lúc qua nửa đêm giờ Việt Nam.
- File mới chưa được commit. Bạn nên commit để khỏi mất lần nữa.