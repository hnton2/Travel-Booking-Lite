Mình đã viết lại `test/bookings.e2e-spec.ts` cho ba API đặt, xem và hủy booking. Kết quả **49/50 pass, 1 fail**, và chỗ fail là do API lệch contract.

- [x] Đọc contract
- [x] Liệt kê case
- [x] Viết spec
- [x] Chạy hai lần trên Supabase local (không phải sửa vòng nào), rồi chạy thêm một lần sau khi format, kết quả như nhau
- [x] Kiểm tra coverage
- [x] Báo cáo

**Tests**: `test/bookings.e2e-spec.ts`, 50 case, lần nào cũng fail đúng case `lists details when the key is malformed`.

**Chỗ lệch contract**
- Contract nói lỗi `VALIDATION_ERROR` có `details`. Khi header `Idempotency-Key` sai định dạng, API trả 400 `VALIDATION_ERROR` nhưng **không có `details`** (`src/bookings/idempotency-key.decorator.ts`).
- Câu "`details` … chỉ có ở `VALIDATION_ERROR` và `INVALID_STAY_DATES`" cũng có thể hiểu là "được phép có", không phải "luôn có".
- Nhóm cần chốt: thêm `details` trong code, hoặc ghi rõ ngoại lệ này trong contract (cả bản trong repo lẫn Claude Doc). Mình giữ nguyên test và không sửa `src/`.

**Coverage** (mọi mã lỗi của ba endpoint đều được assert)

| Mục trong contract | Test |
|---|---|
| Đặt thành công, tự tính số đêm và tiền | `creates a booking and computes nights and price` |
| Email đổi về chữ thường, tên bỏ khoảng trắng, dài 1–100 | `lowercases the email…`, `accepts a guest name of…`, `rejects …` |
| Nhận phòng hôm nay được, hôm qua không; trả phòng phải sau ngày nhận | `accepts check-in today…`, `answers INVALID_STAY_DATES for…` |
| Thiếu field, sai kiểu, field lạ | `rejects a body without…`, `rejects …` |
| `HOTEL_NOT_FOUND`, `BAD_REQUEST` | `answers HOTEL_NOT_FOUND…`, `answers BAD_REQUEST…` |
| Bảng Idempotency-Key và request cùng lúc | nhóm `Idempotency-Key` |
| Xem booking, `cancelledAt`, `BOOKING_NOT_FOUND` | nhóm `GET /bookings/{id}` |
| Hủy, hủy lần hai, hai lệnh hủy cùng lúc, sai method | nhóm `POST /bookings/{id}/cancel` |

**Chưa test**
- **Giá chốt lúc đặt:** muốn kiểm tra phải đổi giá khách sạn trong dữ liệu seed dùng chung.
- **`INTERNAL_ERROR`:** không tạo ra được khi hệ thống đang chạy bình thường.
- **Header `Idempotency-Key` rỗng:** contract không nói rõ trả mã lỗi nào.

Prettier đã format file. Lệnh lint (`oxlint`) chưa chạy được vì cần bạn cấp quyền; bạn có thể chạy `npm run lint`.