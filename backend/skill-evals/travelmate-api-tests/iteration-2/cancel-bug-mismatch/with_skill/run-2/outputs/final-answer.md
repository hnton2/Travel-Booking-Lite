**Tests**: `test/bookings.e2e-spec.ts`, 10 cases, chạy 2 lần với cùng kết quả: 6 pass, 4 fail. Cả 4 case fail đều do API lệch contract (xem bên dưới), không phải lỗi của test.

**Coverage** (`POST /bookings/:id/cancel`):
- Hủy booking `CONFIRMED` trả 200 và đủ body (`toEqual`), `status` là `CANCELLED`, `cancelledAt` có giá trị → pass.
- Không cần body → pass.
- `GET` sau khi hủy thấy `CANCELLED`, `cancelledAt` đã có (trước đó là `null`) → pass.
- `BOOKING_NOT_FOUND` 404 với `BK-999` → pass.
- Gọi `GET` vào path `/cancel` trả `NOT_FOUND` 404 → pass.
- Gửi lại `Idempotency-Key` sau khi hủy thì nhận `CANCELLED` → pass.
- Hủy lần hai trả `BOOKING_ALREADY_CANCELLED` 409 → **fail**.
- `cancelledAt` giữ nguyên sau lần hủy thứ hai bị từ chối → **fail**.
- Hủy `BK-105` (seed đã hủy sẵn, không bị thay đổi) trả 409 → **fail**.
- Hai lệnh hủy cùng lúc, một lệnh 200 và một lệnh 409 → **fail**.

**Contract mismatches**: contract nói hủy booking đã hủy thì trả 409 `BOOKING_ALREADY_CANCELLED`. API thật trả 200 kèm booking `CANCELLED`, và với hai lệnh hủy đồng thời thì cả hai đều nhận 200.
- Nguyên nhân nằm ở `BookingsService.cancel` (`src/bookings/bookings.service.ts`). Khi `UPDATE ... WHERE status='CONFIRMED'` không cập nhật dòng nào, hàm gọi `findOne(id)` và trả luôn booking đó. Nó chỉ ném `BOOKING_NOT_FOUND` khi booking không tồn tại, và không bao giờ ném `BOOKING_ALREADY_CANCELLED`.
- Tôi giữ nguyên các test theo contract và không sửa `src/`. Cách sửa (ném `AppException` 409 khi `findOne` tìm thấy booking) để team quyết định.

**Not covered**:
- Lỗi `INTERNAL_ERROR` không tạo được trên stack khỏe.
- Contract ghi hủy trong `POST /bookings` (`VALIDATION_ERROR`, `INVALID_STAY_DATES`, `IDEMPOTENCY_KEY_REQUIRED`, `IDEMPOTENCY_KEY_REUSED`, `HOTEL_NOT_FOUND`) chưa có test. Script coverage báo 5 mã này chưa được assert vì bạn chỉ yêu cầu endpoint hủy. Tôi có thể bổ sung nếu bạn muốn.

Các booking test tạo ra dùng email riêng của file này, được xóa trong `afterAll`. Ngày lưu trú dùng năm 2099. Tôi không đụng vào `BK-101` đến `BK-105`; `BK-105` chỉ bị gọi hủy để kiểm tra lỗi, không đổi dữ liệu.