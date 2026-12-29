Mình đã viết lại `test/bookings.e2e-spec.ts` theo contract. **41/43 test pass, 2 test fail vì API đang lệch contract.**

- [x] 1. Đọc contract
- [x] 2. Liệt kê case
- [x] 3. Viết spec
- [x] 4. Chạy 2 lần (không cần vòng sửa nào)
- [x] 5. Kiểm tra coverage
- [x] 6. Báo cáo

**Tests**: `test/bookings.e2e-spec.ts`, 43 case, chạy 2 lần trên Supabase local, cả hai lần đều 41 pass và fail đúng 2 case giống nhau.

**Chỗ lệch contract**
- Contract quy định `VALIDATION_ERROR` có `details` (mảng chuỗi). Khi `Idempotency-Key` sai định dạng, API trả 400 `VALIDATION_ERROR` nhưng **không có `details`**. Lỗi xảy ra với cả key có khoảng trắng lẫn key dài 256 ký tự.
- Nguyên nhân ở `src/bookings/idempotency-key.decorator.ts:25`: exception được tạo mà không truyền `details`.
- Mình giữ test theo contract và không sửa `src/`. Nhóm chọn một trong hai: thêm `details` trong code (mình nghĩ nên làm, sửa rất nhỏ), hoặc ghi ngoại lệ này vào contract.

**Coverage**

| Phần contract | Đã test |
| --- | --- |
| `POST /bookings` thành công | đủ body, server tự tính tiền, cắt khoảng trắng tên, đổi email về chữ thường, tên 1 và 100 ký tự, ở 1 đêm |
| `VALIDATION_ERROR` | thiếu từng field, sai kiểu hoặc định dạng, ngày không tồn tại, field lạ, client gửi giá |
| `INVALID_STAY_DATES` | ngày quá khứ, trả phòng không sau ngày nhận, "hôm nay" tính theo giờ Việt Nam |
| `HOTEL_NOT_FOUND`, `BAD_REQUEST` | khách sạn không có, JSON hỏng |
| `Idempotency-Key` | thiếu, sai định dạng, dài 255, gửi lại, gửi lại sau khi hủy, đổi từng field, 5 request cùng lúc |
| `GET /bookings/{id}` | đọc lại booking vừa tạo, booking đã hủy, `BOOKING_NOT_FOUND` |
| Hủy booking | thành công, hủy lần hai, 2 lệnh cùng lúc, `BOOKING_NOT_FOUND` |

Script coverage xác nhận mọi mã lỗi trong dòng "Lỗi:" của ba endpoint booking đều đã được assert.

**Chưa test**
- `INTERNAL_ERROR`: không tạo ra được khi stack đang chạy bình thường.
- Giá đã chốt không đổi khi khách sạn đổi giá: muốn test phải sửa dữ liệu seed dùng chung.
- Hủy sau ngày nhận phòng và các mục khác trong "Cần nhóm chốt": contract chưa quy định.

Mỗi lần chạy, test tự xóa các booking nó tạo và không sửa `BK-101` đến `BK-105`. File này chưa được commit; bạn nên commit để khỏi mất lần nữa.