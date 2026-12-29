Tôi đã viết xong e2e test cho `POST /bookings/:id/cancel`, và nó phát hiện một bug thật trong service. Chạy lần cuối thì 5 test pass, 3 test fail.

File test là `test/bookings-cancel.e2e-spec.ts`. Mỗi test tự đặt một booking mới nên không đụng vào seed. Chạy bằng `npx vitest run --config ./vitest.config.e2e.ts test/bookings-cancel.e2e-spec.ts` (cần `npm run db:start` trước).

**Pass:**
- Hủy booking `CONFIRMED` trả 200, `status: CANCELLED` và có `cancelledAt`.
- `GET /bookings/:id` sau đó cũng thấy `CANCELLED`.
- Gửi lại `Idempotency-Key` sau khi hủy thì nhận `CANCELLED`.
- Id không tồn tại trả 404 `BOOKING_NOT_FOUND`.
- Dùng GET trên route cancel trả 404.

**Fail, vì code lệch contract:**
- Hủy lần hai một booking vừa hủy trả 200, trong khi contract yêu cầu 409 `BOOKING_ALREADY_CANCELLED`.
- Hủy `BK-105` (đã `CANCELLED` trong seed) cũng trả 200 thay vì 409.
- Hai lệnh hủy đồng thời cùng nhận 200, contract yêu cầu một lệnh 200 và một lệnh 409.

**Nguyên nhân:** trong `BookingsService.cancel` (`src/bookings/bookings.service.ts`), khi update không khớp dòng nào (booking đã hủy), code gọi `this.findOne(id)`. Hàm này trả booking hiện tại với 200 và không bao giờ ném `BOOKING_ALREADY_CANCELLED`. Mã lỗi đó chỉ có trong `@ApiConflictResponse`, chưa được ném ở đâu.

Tôi không sửa test cho khớp với hành vi sai, vì `docs/api-contract.md` ghi test e2e lấy contract làm chuẩn. Tôi cũng chưa sửa service vì bạn chỉ yêu cầu viết test. Cách sửa là bỏ `return this.findOne(id)` rồi gọi `findOne(id)` để ném 404 nếu không có, sau đó ném `AppException(HttpStatus.CONFLICT, 'BOOKING_ALREADY_CANCELLED', ...)`. Bạn có muốn tôi sửa luôn không?