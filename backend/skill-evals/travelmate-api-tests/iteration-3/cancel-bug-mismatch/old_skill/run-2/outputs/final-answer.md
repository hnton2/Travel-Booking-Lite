Mình đã viết `test/bookings.e2e-spec.ts` và nó phát hiện **một lỗi thật: hủy một booking đã hủy trả về 200 thay vì 409**.

```
- [x] 1. Đọc contract
- [x] 2. Liệt kê case
- [x] 3. Viết spec
- [x] 4. Chạy hai lần
- [x] 5. Kiểm tra coverage
- [x] 6. Báo cáo
```

**Tests**: `test/bookings.e2e-spec.ts`, 5 case, chạy hai lần với kết quả giống nhau: **3 pass, 2 fail**.

**Coverage**:
- Hủy thành công: 200, body đầy đủ, đọc lại bằng GET thấy đã lưu → `cancels a CONFIRMED booking…` (pass)
- `BOOKING_NOT_FOUND` → `answers BOOKING_NOT_FOUND for an unknown id` (pass)
- Gửi lại `Idempotency-Key` sau khi hủy nhận về `CANCELLED` → `returns the booking as CANCELLED when its Idempotency-Key is replayed` (pass)
- `BOOKING_ALREADY_CANCELLED` khi hủy lần hai → `answers BOOKING_ALREADY_CANCELLED on the second cancel…` (**fail**)
- Hai lệnh hủy cùng lúc → `lets one of two simultaneous cancels win…` (**fail**)

**Contract mismatches**:
- Hủy lần hai: contract yêu cầu 409 `BOOKING_ALREADY_CANCELLED`, API trả 200.
- Hai lệnh hủy cùng lúc: contract yêu cầu một 200 và một 409, API trả hai 200.

**Nguyên nhân**: ở `src/bookings/bookings.service.ts:92-94`, khi lệnh update không khớp dòng nào (booking không còn `CONFIRMED`), `cancel()` trả luôn `this.findOne(id)`. Mã không tồn tại thì vẫn ra 404 đúng, nhưng booking đã hủy thì ra 200.

Nếu nhóm chọn sửa API theo contract, thay dòng 94 bằng đoạn này:

```ts
await this.findOne(id); // ném BOOKING_NOT_FOUND nếu không tồn tại
throw new AppException(
  HttpStatus.CONFLICT,
  'BOOKING_ALREADY_CANCELLED',
  `Booking "${id}" đã được hủy trước đó.`,
);
```

Mình chưa sửa `src/` vì bạn chỉ yêu cầu viết test, và việc sửa API hay sửa contract là do nhóm quyết. Bạn muốn thì mình áp dụng rồi chạy lại test.

**Not covered**:
- **BK-105 (đã hủy sẵn trong seed):** mình không gọi cancel lên dòng dùng chung này. Trường hợp "đã hủy" đã được kiểm tra bằng booking do test tự tạo.
- **`INTERNAL_ERROR`:** không tạo ra được khi stack local đang chạy bình thường.
- **`POST /bookings` và `GET /bookings/{id}`:** ngoài phạm vi yêu cầu. Script coverage báo thiếu 5 mã lỗi của `POST /bookings`. Nó cũng đánh dấu `GET /bookings/{id}` là đã có `BOOKING_NOT_FOUND`, nhưng thực ra mã đó chỉ được kiểm tra qua endpoint hủy.