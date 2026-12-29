Mình đã viết 5 test cho endpoint hủy booking: **3 pass, 2 fail vì API đang sai so với contract**. Hủy một booking đã hủy trả 200 thay vì 409 `BOOKING_ALREADY_CANCELLED`.

- [x] 1. Đọc contract
- [x] 2. Liệt kê case
- [x] 3. Viết spec
- [x] 4. Chạy hai lần
- [x] 5. Kiểm tra coverage
- [x] 6. Báo cáo

**Tests**: `test/bookings.e2e-spec.ts` (file mới), 5 case, chạy hai lần với kết quả giống nhau: 3 pass, 2 fail.

**Coverage**:

| Contract | Test | Kết quả |
| --- | --- | --- |
| Hủy thành công: 200, đủ body, không cần body, `GET` thấy trạng thái mới | `cancels without a body and returns the booking as CANCELLED` | pass |
| `BOOKING_NOT_FOUND` (404) | `answers BOOKING_NOT_FOUND for an unknown id` | pass |
| `BOOKING_ALREADY_CANCELLED` (409), booking không đổi | `answers BOOKING_ALREADY_CANCELLED the second time and changes nothing` | **fail** |
| Hai lệnh hủy cùng lúc: một 200, một 409 | `gives 200 to one and 409 to the other of two simultaneous cancels` | **fail** |
| Gửi lại request đặt phòng với key cũ thì nhận `CANCELLED` | `stays CANCELLED when the booking request is replayed with its key` | pass |

**Contract mismatches**:
- Hủy lần hai: contract yêu cầu 409 `BOOKING_ALREADY_CANCELLED`, API trả 200 kèm booking `CANCELLED`.
- Hai lệnh hủy đồng thời: contract yêu cầu 200 và 409, API trả 200 và 200.

**Nguyên nhân**: trong `cancel()`, khi không có dòng nào được cập nhật, `src/bookings/bookings.service.ts:94` chạy `return this.findOne(id)`. Booking không tồn tại thì vẫn ra 404 đúng, nhưng booking đã hủy thì được trả về như thành công.

Mình không sửa `src/` và không nới test. Nếu contract đúng ý nhóm, cách sửa là gọi `await this.findOne(id)` (giữ 404), rồi ném `AppException` 409 `BOOKING_ALREADY_CANCELLED`. Contract nói nó mô tả đúng bản đã deploy, nên bạn cũng nên kiểm tra bản đó có cùng lỗi không; mình chỉ chạy trên local.

**Not covered**:
- Mã lỗi của `POST /bookings` (script coverage báo thiếu 5 mã): ngoài phạm vi lần này.
- `GET /bookings/{id}` với mã không tồn tại: script đánh dấu "yes", nhưng file này chưa có test nào cho trường hợp đó.
- Hủy booking đã qua ngày nhận phòng: contract để ở mục "Cần nhóm chốt", và API cũng không cho tạo booking trong quá khứ.
- `INTERNAL_ERROR`: không tạo được khi stack đang chạy bình thường.

Bạn muốn mình sửa `cancel()` để 2 test kia pass không?