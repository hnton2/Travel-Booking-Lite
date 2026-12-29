Tôi đã viết 6 test cho `POST /bookings/:id/cancel`, trong đó **2 test fail vì API đang làm sai contract**: hủy một booking đã hủy vẫn trả 200 thay vì 409.

```
- [x] 1. Đọc contract
- [x] 2. Liệt kê case
- [x] 3. Viết spec
- [x] 4. Chạy hai lần
- [x] 5. Kiểm tra coverage
- [x] 6. Báo cáo
```

**Tests**: `test/bookings.e2e-spec.ts` (file mới), 6 case. Chạy hai lần, cả hai lần đều 4 pass, 2 fail.

**Coverage**

| Contract | Test | Kết quả |
| --- | --- | --- |
| Hủy thành công: 200, đủ body, `status` là `CANCELLED`, có `cancelledAt` | `cancels a confirmed booking and returns it with status CANCELLED` | pass |
| Trạng thái hủy được lưu lại | `keeps the booking CANCELLED when it is read again` | pass |
| `BOOKING_NOT_FOUND` | `answers BOOKING_NOT_FOUND for an unknown id` | pass |
| `BOOKING_ALREADY_CANCELLED` | `answers BOOKING_ALREADY_CANCELLED on the second cancel` | **fail** |
| Hai lệnh hủy cùng lúc: một 200, một 409 | `gives one 200 and one 409 to two simultaneous cancels` | **fail** |
| Gửi lại request đặt phòng sau khi hủy nhận về `CANCELLED` | `returns the CANCELLED booking when the create request is sent again` | pass |

**Contract mismatches**
- Hủy lần hai: contract yêu cầu 409 `BOOKING_ALREADY_CANCELLED`, API trả 200.
- Hai lệnh hủy cùng lúc: contract yêu cầu một 200 và một 409, API trả 200 cho cả hai.

**Nguyên nhân**: trong `src/bookings/bookings.service.ts`, khi lệnh update trong `cancel()` không khớp dòng `CONFIRMED` nào, hàm chạy tiếp `return this.findOne(id)`. Booking đã hủy vì thế được trả về như một lần hủy thành công. Cách sửa là sau `findOne(id)` (vẫn giữ 404 cho mã không tồn tại) thì ném `AppException` 409 `BOOKING_ALREADY_CANCELLED`.

Contract ghi là mô tả đúng bản đã deploy, nên bản trên Cloudflare có thể cũng bị lỗi này. Tôi chưa kiểm tra, vì test không được chạy vào đó. Tôi không sửa `src/`; nếu bạn muốn, tôi sửa và chạy lại test.

**Not covered**
- **Các mã lỗi của `POST /bookings`:** script coverage báo thiếu 5 mã (`VALIDATION_ERROR`, `INVALID_STAY_DATES`, `IDEMPOTENCY_KEY_REQUIRED`, `IDEMPOTENCY_KEY_REUSED`, `HOTEL_NOT_FOUND`). Chúng nằm ngoài phạm vi bạn yêu cầu.
- **`GET /bookings/{id}`:** script đánh dấu `BOOKING_NOT_FOUND` là "yes", nhưng file này chưa có test GET cho mã đó.
- **Hủy sau ngày nhận phòng:** contract còn để ở mục "Cần nhóm chốt", và API không cho tạo booking có ngày quá khứ.
- **Lint:** `oxlint` chưa chạy được vì lệnh cần bạn phê duyệt. Prettier đã pass.