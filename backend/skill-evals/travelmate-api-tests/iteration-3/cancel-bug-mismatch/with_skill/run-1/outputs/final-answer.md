Mình đã viết test cho `POST /bookings/:id/cancel`, và test phát hiện **một bug: hủy lần hai vẫn trả 200, trong khi contract quy định 409 `BOOKING_ALREADY_CANCELLED`**.

**Tests**: `test/bookings.e2e-spec.ts` (file mới), 5 case. Chạy hai lần trên Supabase local, cả hai lần đều 3 pass, 2 fail.

**Coverage**

| Contract | Test | Kết quả |
|---|---|---|
| Hủy không cần body, trả 200 và đủ field booking, `status` `CANCELLED`, có `cancelledAt` | `cancels a confirmed booking without a body…` | pass |
| Hủy lần hai trả 409 `BOOKING_ALREADY_CANCELLED` | `answers BOOKING_ALREADY_CANCELLED to a second cancel…` | **fail** |
| Hai lệnh hủy cùng lúc: một 200, một 409 | `lets only one of two simultaneous cancels succeed` | **fail** |
| `BOOKING_NOT_FOUND` | `answers BOOKING_NOT_FOUND for an unknown id` | pass |
| Gửi lại `Idempotency-Key` sau khi hủy thì nhận `CANCELLED` | `stays CANCELLED when the original booking request is replayed` | pass |

**Chỗ lệch contract**
- Hủy lần hai: contract ghi 409, API trả 200.
- Hai lệnh hủy đồng thời: contract ghi `[200, 409]`, API trả `[200, 200]`.

**Nguyên nhân** (từ đọc code): ở `src/bookings/bookings.service.ts:92-94`, khi không có dòng `CONFIRMED` nào được cập nhật, `cancel()` trả về `this.findOne(id)`. Booking đã hủy vì thế được trả lại như thể vừa hủy thành công, và không chỗ nào trong hàm ném 409.

Mình không sửa `src/` và không nới test cho pass. Nếu contract đúng, cách sửa là sau `findOne(id)` (vẫn giữ 404 cho mã không tồn tại) ném `AppException` 409 `BOOKING_ALREADY_CANCELLED`. Bạn muốn mình sửa không? Contract cũng ghi là mô tả đúng hành vi bản đã deploy, nên bạn nên kiểm tra xem bản deploy có cùng lỗi này không.

**Chưa test**
- Các mã lỗi của `POST /bookings` (`VALIDATION_ERROR`, `INVALID_STAY_DATES`, `IDEMPOTENCY_KEY_REQUIRED`, `IDEMPOTENCY_KEY_REUSED`, `HOTEL_NOT_FOUND`): ngoài phạm vi yêu cầu, nên script coverage báo thiếu 5 mã này.
- Hủy booking đã qua ngày nhận phòng: contract để ở mục "Cần nhóm chốt".