Mình đã viết `test/bookings.e2e-spec.ts` cho `POST /bookings/:id/cancel`. 6 trong 9 case pass và 3 case fail, vì API không làm đúng contract.

**Tests**: `test/bookings.e2e-spec.ts`, 9 case, chạy 2 lần. Cả hai lần đều 6 pass và 3 fail, kết quả giống nhau.

**Coverage**:
- Hủy thành công, 200, body đầy đủ (`toEqual`) → `cancels a CONFIRMED booking…`
- Chỉ `status` và `cancelledAt` đổi → `keeps everything except status and cancelledAt unchanged`
- Hủy xong, GET trả `CANCELLED` → `persists the cancellation…`
- `BOOKING_NOT_FOUND` (404, id `BK-999`) → `answers BOOKING_NOT_FOUND…`
- Gửi lại cùng `Idempotency-Key` sau khi hủy thì nhận `CANCELLED` → `never goes back…`
- GET trên đường dẫn cancel trả `NOT_FOUND` và không hủy gì → `does not accept GET…`
- `BOOKING_ALREADY_CANCELLED` (409) khi hủy lần hai → `…on the second cancel` (FAIL)
- 409 với booking seed `BK-105` đã hủy sẵn → `…for the seeded cancelled booking BK-105` (FAIL)
- Hai lệnh hủy cùng lúc, một 200 và một 409 → `two simultaneous cancels…` (FAIL)

**Contract mismatches**:
- Contract: hủy lần hai trả 409 `BOOKING_ALREADY_CANCELLED`. API trả 200 kèm booking đã hủy.
- Contract: hai lệnh hủy cùng lúc thì một 200 và một 409. API trả [200, 200].
- Nguyên nhân nằm ở `src/bookings/bookings.service.ts:80-95`. `cancel()` update có điều kiện `status = 'CONFIRMED'`. Khi không có dòng nào khớp, nó gọi `findOne(id)` rồi trả 200. Lẽ ra nhánh đó phải ném `BOOKING_ALREADY_CANCELLED`.
- Mình giữ test đúng theo contract và không sửa `src/`. Sửa API là việc của nhóm.

**Not covered**:
- Các mã lỗi của `POST /bookings` (`VALIDATION_ERROR`, `INVALID_STAY_DATES`, `IDEMPOTENCY_KEY_REQUIRED`, `IDEMPOTENCY_KEY_REUSED`, `HOTEL_NOT_FOUND`). Bạn chỉ yêu cầu endpoint hủy, nên mình chưa viết. Mình có thể bổ sung nếu bạn muốn.
- `INTERNAL_ERROR`. Không tạo được lỗi này trên stack đang chạy bình thường.
- Hủy booking sau ngày nhận phòng. Mục này nằm trong "Cần nhóm chốt" của contract nên mình không viết test.

Các booking test tạo ra được xóa trong `afterAll` theo email riêng. Test chỉ gửi POST cancel tới `BK-105`. Nó đã `CANCELLED` sẵn nên không bị đổi gì. Tuy vậy, vì bug trên, lệnh đó nhận 200 chứ không phải 409. Nếu code cũ ghi đè `cancelled_at` thì đó chỉ là suy đoán của mình, và mình chưa kiểm tra.