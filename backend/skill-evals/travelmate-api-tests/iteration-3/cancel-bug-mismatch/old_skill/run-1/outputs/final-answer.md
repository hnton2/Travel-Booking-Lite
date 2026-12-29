Tôi đã viết 6 test e2e cho `POST /bookings/:id/cancel`. **4 test pass, 2 test fail vì API đang làm sai contract: hủy một booking đã hủy vẫn trả 200 thay vì 409.**

**Test:** `test/bookings.e2e-spec.ts` (file mới), chạy 2 lần trên Supabase local, cả hai lần cùng kết quả.

| Điều trong contract | Test | Kết quả |
| --- | --- | --- |
| Hủy không cần body, trả 200 và booking `CANCELLED` | `cancels a CONFIRMED booking…` | pass |
| Trạng thái hủy được lưu lại | `persists the cancellation` | pass |
| Hủy lần hai trả 409 `BOOKING_ALREADY_CANCELLED` | `answers BOOKING_ALREADY_CANCELLED on the second cancel…` | **fail** |
| Hai lệnh hủy cùng lúc: một 200, một 409 | `gives one 200 and one 409…` | **fail** |
| Mã không tồn tại trả 404 `BOOKING_NOT_FOUND` | `answers BOOKING_NOT_FOUND for an unknown id` | pass |
| Gửi lại cùng `Idempotency-Key` sau khi hủy nhận `CANCELLED` | `returns CANCELLED when the original booking request is replayed` | pass |

**Chỗ lệch contract**
- **Hủy lần hai:** contract yêu cầu 409, API trả 200.
- **Hai lệnh hủy đồng thời:** contract yêu cầu 200 và 409, API trả 200 và 200.

**Nguyên nhân:** ở `src/bookings/bookings.service.ts:92-94`, khi không có dòng `CONFIRMED` nào được cập nhật, `cancel()` gọi `findOne(id)` rồi trả luôn booking đó. Dữ liệu không bị ghi đè, `cancelledAt` vẫn giữ giá trị của lần hủy đầu; chỉ phản hồi là sai.

Tôi giữ nguyên test theo contract và không sửa `src/`. Nếu nhóm muốn sửa API, chỉ cần gọi `findOne(id)` để giữ lỗi 404, sau đó ném `AppException` 409 `BOOKING_ALREADY_CANCELLED`. Tôi làm được nếu bạn đồng ý. Nếu nhóm muốn giữ hành vi hiện tại thì cần sửa contract (cả file trong repo lẫn Claude Doc) và 2 test này.

**Chưa test**
- **Hủy booking đã qua ngày nhận phòng:** contract xếp mục này vào "Cần nhóm chốt".
- **`POST /bookings` và `GET /bookings/{id}`:** ngoài phạm vi lần này. Script kiểm coverage báo thiếu 5 mã lỗi, đều của `POST /bookings`. Nó cũng đánh dấu `GET /bookings/{id}` đã có `BOOKING_NOT_FOUND`, nhưng thực ra chưa có test nào gọi GET với mã không tồn tại.