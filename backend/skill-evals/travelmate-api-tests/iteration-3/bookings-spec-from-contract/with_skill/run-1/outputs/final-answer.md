Mình đã viết lại `test/bookings.e2e-spec.ts` cho 3 API đặt, xem và hủy booking, bám theo `docs/api-contract.md`. Kết quả là **42 case pass, 3 case fail**, và 3 case fail này do API lệch với contract.

**Tests**: `test/bookings.e2e-spec.ts`, 45 case, chạy trên Supabase local. Các lần chạy đều ra cùng kết quả, kể cả sau khi sửa lint và format.

**Chỗ lệch contract**
- **Contract:** `VALIDATION_ERROR` có `details`, là một mảng chuỗi.
- **API:** khi header `Idempotency-Key` sai (256 ký tự, có dấu cách, hoặc không phải ASCII), API trả đúng 400 `VALIDATION_ERROR` nhưng không có `details`. Nguyên nhân nằm ở `src/bookings/idempotency-key.decorator.ts`, chỗ ném lỗi không truyền `details`.
- **Cần nhóm chốt:** câu "`details` … chỉ có ở `VALIDATION_ERROR` và `INVALID_STAY_DATES`" cũng có thể hiểu là không bắt buộc lúc nào cũng có. Mình hiểu là bắt buộc. Nếu đúng vậy thì sửa decorator, còn không thì sửa contract (cả bản Claude Doc) và nới assertion. Mình chưa đụng vào `src/`.

**Coverage** (mỗi mã lỗi trên dòng "Lỗi:" của 3 endpoint booking đều có test)

| Mục trong contract | Test |
| --- | --- |
| Đặt phòng thành công, server tự tính `nights` và `totalPrice` | `creates a booking and computes…` |
| Bỏ khoảng trắng tên, email về chữ thường, tên 1 và 100 ký tự | `trims guestName…`, `accepts a guestName at the length bounds` |
| Nhận phòng đúng hôm nay (giờ Việt Nam) | `accepts check-in today in Vietnam…` |
| `VALIDATION_ERROR` (body) | `…when <field> is missing`, `…when <lý do>` |
| `VALIDATION_ERROR` (header), key 255 ký tự | `…when the key …` (3 case fail), `accepts a key of 255 characters` |
| `INVALID_STAY_DATES` | `answers INVALID_STAY_DATES when …` |
| `HOTEL_NOT_FOUND`, `BAD_REQUEST` | hai test cùng tên mã lỗi |
| Bảng `Idempotency-Key` và request đồng thời | nhóm `Idempotency-Key` |
| Xem booking, `BOOKING_NOT_FOUND` | nhóm `GET /bookings/{id}` |
| Hủy, hủy lần hai, hai lệnh hủy cùng lúc, mã không tồn tại | nhóm `POST /bookings/{id}/cancel` |

**Chưa test**
- **Giá chốt lúc đặt:** muốn kiểm tra phải đổi giá khách sạn trong dữ liệu seed dùng chung.
- **`INTERNAL_ERROR`:** không tạo được khi stack đang chạy bình thường.
- **`NOT_FOUND` (sai đường dẫn hoặc method):** `test/hotels.e2e-spec.ts` đã có một case cho đường dẫn sai, còn sai method thì chưa.

Vì file cũ đã mất nên mình không đối chiếu được, bộ này có thể không giống hệt bộ cũ.