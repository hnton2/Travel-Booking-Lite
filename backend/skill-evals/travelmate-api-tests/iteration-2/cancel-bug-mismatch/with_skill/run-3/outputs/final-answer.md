Tôi đã viết `test/bookings.e2e-spec.ts` với 9 case cho `POST /bookings/:id/cancel`. 5 case pass và 4 case fail vì API không đúng contract. Tôi chưa sửa `src/` và không nới lỏng test.

**Tests**: `test/bookings.e2e-spec.ts`, 9 case, chạy 2 lần với cùng kết quả (5 pass, 4 fail). Test chạy trên Supabase local. Mỗi case tạo booking riêng ở năm 2099 và `afterAll` xóa các booking đó. Test không đụng tới BK-101 đến BK-105.

**Coverage**:
- Hủy thành công, 200, toàn bộ body: `cancels a confirmed booking and returns it with status CANCELLED`
- Hủy xong thì GET thấy `CANCELLED` và `cancelledAt` có giá trị: `persists the cancellation…`
- Hủy lần hai trả 409 `BOOKING_ALREADY_CANCELLED`: `answers BOOKING_ALREADY_CANCELLED (409) when cancelling twice` (**fail**)
- Hủy booking seed đã hủy sẵn (BK-105) trả 409: `…seed booking that is already cancelled (BK-105)` (**fail**)
- `cancelledAt` không đổi sau lệnh hủy bị từ chối: `keeps the original cancelledAt…` (**fail**)
- Hai lệnh hủy cùng lúc, một nhận 200 và một nhận 409: `with two simultaneous cancels…` (**fail**)
- Booking không tồn tại (BK-999) trả 404 `BOOKING_NOT_FOUND`: `answers BOOKING_NOT_FOUND (404)…`
- Gửi lại đặt phòng cùng Idempotency-Key sau khi hủy thì nhận `CANCELLED`: `returns CANCELLED when an idempotent booking request is replayed…`
- Sai method trên đường dẫn hủy trả 404 `NOT_FOUND`: `answers NOT_FOUND (404) for a wrong method…`

**Contract mismatches**: contract nói hủy booking đã hủy thì trả 409 `BOOKING_ALREADY_CANCELLED`. API trả 200 kèm booking đã hủy.
- **Nguyên nhân:** `BookingsService.cancel` (`src/bookings/bookings.service.ts`) khi không update được dòng nào thì chỉ gọi `findOne(id)` rồi trả booking. Nó không kiểm tra `status` và không bao giờ ném `BOOKING_ALREADY_CANCELLED`.
- **Hệ quả:** hai lệnh hủy cùng lúc đều nhận 200, không có lệnh nào nhận 409.
- **Cách sửa gợi ý:** trong nhánh đó, nếu booking tìm được có `status === 'CANCELLED'` thì ném `AppException(409, 'BOOKING_ALREADY_CANCELLED', …)`. Việc sửa API hay sửa contract là quyết định của nhóm.

**Not covered**: contract không có mã lỗi nào khác cho endpoint hủy. Với `INTERNAL_ERROR`, stack local đang chạy bình thường nên không tạo ra được lỗi này.

Script coverage báo thiếu 5 mã lỗi của `POST /bookings`: `VALIDATION_ERROR`, `INVALID_STAY_DATES`, `IDEMPOTENCY_KEY_REQUIRED`, `IDEMPOTENCY_KEY_REUSED`, `HOTEL_NOT_FOUND`. Tôi chưa viết test cho các mã này vì bạn chỉ yêu cầu endpoint hủy. Tôi có thể bổ sung nếu bạn muốn.