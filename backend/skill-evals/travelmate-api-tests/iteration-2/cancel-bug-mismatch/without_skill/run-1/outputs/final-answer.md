Mình đã viết `test/bookings-cancel.e2e-spec.ts`. Chạy trên Supabase local thì 4 test pass và 3 test fail, vì endpoint đang có lỗi so với contract.

**Lỗi tìm được:** `BookingsService.cancel()` (`src/bookings/bookings.service.ts`) không bao giờ trả `BOOKING_ALREADY_CANCELLED`. Khi không update được dòng nào, nó chỉ gọi `findOne(id)`. Với booking đã hủy, kết quả là 200 kèm booking `CANCELLED`, trong khi `docs/api-contract.md` và `@ApiConflictResponse` đều nói phải trả 409. Controller cũng khai báo mã lỗi này, nhưng không có chỗ nào trong code ném nó. Tìm lại bằng cách chạy:

```
npx vitest run --config ./vitest.config.e2e.ts test/bookings-cancel.e2e-spec.ts
```

**Test pass (4):**
- Hủy booking `CONFIRMED` trả 200 đúng dạng booking, có `cancelledAt`.
- `GET` sau đó thấy `CANCELLED` (đã lưu thật).
- ID không tồn tại trả 404 `BOOKING_NOT_FOUND`.
- `GET /bookings/:id/cancel` trả 404 `NOT_FOUND`.

**Test fail (3), đều do lỗi trên:**
- Hủy hai lần liên tiếp nhận 200 thay vì 409.
- Hủy `BK-105` (seed đã `CANCELLED`) nhận 200 thay vì 409.
- Hai lệnh hủy đồng thời nhận `[200, 200]` thay vì `[200, 409]`.

**Cách viết test:**
- Mỗi test tự tạo booking mới (năm 2099, `HT-001`) nên không đụng seed.
- Test tái dùng `createTestApp()` như `hotels.e2e-spec.ts`.
- Test cũng kiểm tra `cancelledAt` của lần hủy đầu không bị ghi đè.

Mình chưa sửa service vì bạn chỉ yêu cầu test. Cách sửa gọn là khi `cancel()` không update được dòng nào, gọi `findOne(id)` (ném 404 nếu không có), rồi ném `AppException(409, 'BOOKING_ALREADY_CANCELLED', ...)`. Bạn muốn mình sửa luôn không?