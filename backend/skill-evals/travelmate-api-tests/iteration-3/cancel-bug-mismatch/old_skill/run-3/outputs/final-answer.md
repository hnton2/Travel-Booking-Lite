Tôi đã viết e2e test cho `POST /bookings/:id/cancel` và phát hiện **API đang sai contract: hủy một booking đã hủy vẫn trả 200 thay vì 409**.

```
- [x] 1. Đọc contract
- [x] 2. Liệt kê case
- [x] 3. Viết spec
- [x] 4. Chạy hai lần (không cần vòng sửa test nào)
- [x] 5. Kiểm tra coverage
- [x] 6. Báo cáo
```

**Tests**: `test/bookings.e2e-spec.ts` (file mới), 6 case, chạy hai lần với cùng kết quả: **4 pass, 2 fail**.

**Coverage**

| Điều trong contract | Test | Kết quả |
| --- | --- | --- |
| Hủy trả 200, `CANCELLED`, không cần body, đúng dạng Booking | `returns the booking as CANCELLED with 200, without a body` | pass |
| Trạng thái hủy được lưu lại | `keeps the booking CANCELLED for later reads` | pass |
| Hủy lần hai trả 409 `BOOKING_ALREADY_CANCELLED` | `answers BOOKING_ALREADY_CANCELLED to a second cancel` | **fail** |
| Hai lệnh hủy cùng lúc: một 200, một 409 | `gives one 200 and one 409 to two simultaneous cancels` | **fail** |
| `BOOKING_NOT_FOUND` | `answers BOOKING_NOT_FOUND for an unknown id` | pass |
| Gửi lại `Idempotency-Key` sau khi hủy nhận về `CANCELLED` | `is reflected when the booking request is replayed with its Idempotency-Key` | pass |

**Contract mismatches**
- Hủy lần hai: contract ghi 409 `BOOKING_ALREADY_CANCELLED`, API trả 200.
- Hai lệnh hủy cùng lúc: contract ghi 200 và 409, API trả 200 và 200.

**Nguyên nhân:** ở `src/bookings/bookings.service.ts:92-94`, khi lệnh update không khớp dòng `CONFIRMED` nào, `cancel()` gọi `findOne(id)` rồi trả booking đó về như một lần hủy thành công. Mã không tồn tại vẫn ra 404 đúng, nhưng booking đã hủy thì ra 200.

Tôi không sửa `src/` và không nới test cho pass. Contract nói nó mô tả đúng bản đã deploy, nên nhóm cần chọn một trong hai:
- **Sửa API:** sau `findOne(id)`, ném 409 `BOOKING_ALREADY_CANCELLED`. Thay đổi này nhỏ, tôi làm được nếu bạn muốn.
- **Sửa contract:** nếu muốn hủy lặp lại vẫn trả 200, cần cập nhật cả `docs/api-contract.md` và bản Claude Doc.

Tôi chỉ chạy trên Supabase ở máy, chưa kiểm tra bản đã deploy.

**Not covered**
- Năm mã lỗi của `POST /bookings` mà script coverage báo thiếu: ngoài phạm vi yêu cầu lần này.
- `GET /bookings/{id}`: script đánh dấu `BOOKING_NOT_FOUND` là "yes", nhưng chưa có test nào gọi GET với mã không tồn tại.
- Hủy booking đã qua ngày nhận phòng: contract để ở mục "Cần nhóm chốt".
- `INTERNAL_ERROR`: không tạo ra được khi stack đang chạy bình thường.