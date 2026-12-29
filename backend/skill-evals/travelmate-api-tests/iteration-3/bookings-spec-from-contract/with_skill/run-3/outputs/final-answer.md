Mình đã viết lại `test/bookings.e2e-spec.ts` theo contract. Kết quả là **41/44 test pass**. 3 test còn fail do API trả khác contract, mình giữ nguyên, không nới test và không sửa `src/`.

- [x] Đọc contract
- [x] Liệt kê case
- [x] Viết spec
- [x] Chạy 2 lần
- [x] Kiểm tra độ phủ
- [x] Báo cáo

**Tests**: `test/bookings.e2e-spec.ts`, 44 case, chạy 2 lần trên Supabase local, cả hai lần đều 41 pass và 3 fail giống nhau.

**Contract mismatches**
- Contract nói lỗi `VALIDATION_ERROR` có `details` là mảng chuỗi. Khi header `Idempotency-Key` sai (có khoảng trắng, không phải ASCII, hoặc dài 256 ký tự), API trả đúng 400 và `VALIDATION_ERROR` nhưng **không có `details`**.
- Nguyên nhân ở `src/bookings/idempotency-key.decorator.ts:25`: chỗ ném lỗi này không truyền `details`.
- Nhóm cần chọn: thêm `details` trong code, hoặc ghi ngoại lệ này vào contract (cả file trong repo lẫn Claude Doc).

**Coverage** (script xác nhận mọi mã lỗi của 3 endpoint booking đều được assert)

| Mục trong contract | Test |
| --- | --- |
| Tạo booking, tính `nights` và `totalPrice` | `creates a booking and computes nights and price` |
| Cắt khoảng trắng tên, email về chữ thường | `trims guestName and lowercases guestEmail` |
| `guestName` 1–100 ký tự | `accepts a guestName of …`, `rejects … guestName` |
| Nhận phòng hôm nay hoặc hôm qua (giờ Việt Nam) | `accepts check-in today…`, `rejects check-in yesterday…` |
| `VALIDATION_ERROR` ở body | `rejects a missing …`, `rejects … with VALIDATION_ERROR` |
| `INVALID_STAY_DATES` | `rejects … with INVALID_STAY_DATES` |
| `HOTEL_NOT_FOUND`, `BAD_REQUEST` | `answers … for …` |
| Bảng Idempotency-Key, request đồng thời | nhóm `Idempotency-Key` |
| Xem booking, kể cả booking đã hủy | nhóm `GET /bookings/{id}` |
| Hủy, hủy lần hai, hai lệnh hủy cùng lúc, mã không tồn tại | nhóm `POST /bookings/{id}/cancel` |

**Not covered**
- `INTERNAL_ERROR`: không tạo được khi stack đang chạy bình thường.
- Giữ giá đã chốt khi giá khách sạn đổi: test không được sửa dữ liệu khách sạn dùng chung.
- `NOT_FOUND` (sai đường dẫn hoặc method): đây là quy ước chung, không nằm trong danh sách lỗi của endpoint booking nào.