Mình đã viết e2e test cho `POST /bookings/:id/cancel`. Chạy trên Supabase local thì 4 test pass và 3 test fail. Cả 3 lần fail đều do lỗi trong service, không phải do test.

**File:** `test/bookings-cancel.e2e-spec.ts`. Test dùng `createTestApp`, theo cùng kiểu với `hotels.e2e-spec.ts`. Mỗi test tự tạo booking mới qua `POST /bookings`, nên dữ liệu seed không bị sửa.

| Test | Kết quả |
|---|---|
| Hủy booking `CONFIRMED` trả 200, đúng dạng Booking, có `cancelledAt` | pass |
| `GET` lại sau khi hủy vẫn thấy `CANCELLED` | pass |
| Id không tồn tại trả 404 `BOOKING_NOT_FOUND` | pass |
| `GET /bookings/:id/cancel` trả 404 `NOT_FOUND` và booking vẫn `CONFIRMED` | pass |
| Hủy lần hai trả 409 `BOOKING_ALREADY_CANCELLED`, `cancelledAt` không đổi | **fail** (nhận 200) |
| Hủy `BK-105` (đã `CANCELLED` trong seed) trả 409 | **fail** (nhận 200) |
| Hai lệnh hủy đồng thời cho ra một 200 và một 409 | **fail** (nhận 200 và 200) |

**Lỗi trong code:** `BookingsService.cancel` (`src/bookings/bookings.service.ts:80-95`) không bao giờ trả `BOOKING_ALREADY_CANCELLED`. Khi không cập nhật được dòng nào, nó gọi `findOne(id)` rồi trả booking `CANCELLED` với mã 200. Nó chỉ trả đúng 404 khi id không tồn tại. `docs/api-contract.md` (dòng 163) và controller (`@ApiConflictResponse`) đều quy định hủy lần hai phải trả 409. Mình giữ nguyên test theo contract. Nếu sửa test cho khớp hành vi hiện tại thì lỗi này bị che đi.

**Cách sửa:** trong `cancel`, nếu `findOne` trả về booking có `status === 'CANCELLED'` thì ném `new AppException(HttpStatus.CONFLICT, 'BOOKING_ALREADY_CANCELLED', '...')`. Mình chưa sửa vì bạn chỉ yêu cầu viết test. Bạn muốn mình sửa luôn không?

Chạy lại bằng `npm run db:start` rồi `npm run test:e2e`.