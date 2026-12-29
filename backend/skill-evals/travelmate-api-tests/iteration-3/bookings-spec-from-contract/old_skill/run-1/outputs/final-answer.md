Mình đã viết lại `test/bookings.e2e-spec.ts` theo contract. **49 test đều pass, chạy 2 lần**, và không thấy chỗ nào API lệch contract.

```
- [x] 1. Đọc contract cho từng endpoint
- [x] 2. Liệt kê case
- [x] 3. Viết spec
- [x] 4. Chạy 2 lần
- [x] 5. Kiểm tra coverage
- [x] 6. Báo cáo
```

**Coverage** (mục trong contract → nhóm test):

| Contract | Test |
| --- | --- |
| Đặt phòng thành công, đủ body, số đêm và tổng tiền | `creates a booking and computes…`, `accepts a one-night stay` |
| Bỏ khoảng trắng tên, đổi email về chữ thường, tên 1–100 ký tự | `trims the guest name…`, `accepts a guest name of…` |
| `VALIDATION_ERROR`: thiếu field, sai kiểu, sai định dạng, field lạ | `answers VALIDATION_ERROR when…` |
| `INVALID_STAY_DATES` kèm `details` | `answers INVALID_STAY_DATES when…`, `lists one detail per broken date rule` |
| "Hôm nay" tính theo giờ Việt Nam | `when UTC is still a day behind Vietnam` (giả lập đồng hồ) |
| `HOTEL_NOT_FOUND`, `BAD_REQUEST` | hai test cùng tên mã lỗi |
| Bảng Idempotency-Key, độ dài và ký tự của key, gửi đồng thời | nhóm `Idempotency-Key` |
| Xem booking, booking đã hủy, `BOOKING_NOT_FOUND` | nhóm `GET /bookings/{id}` |
| Hủy, hủy lần hai, hai lệnh hủy đồng thời, mã không tồn tại | nhóm `POST /bookings/{id}/cancel` |

Script coverage xác nhận mọi mã lỗi của 3 endpoint booking đều có test.

**Chưa kiểm tra:**
- **Giá chốt lúc đặt** (đổi giá khách sạn không ảnh hưởng booking cũ): phải sửa dữ liệu khách sạn dùng chung.
- **`INTERNAL_ERROR`:** không tạo được khi stack đang chạy bình thường.
- **Sai method (`NOT_FOUND`):** chưa có test cho đường dẫn booking. `hotels.e2e-spec.ts` mới chỉ kiểm tra đường dẫn không tồn tại.
- **Mục "Cần nhóm chốt"** (phòng trống, hủy sau ngày nhận phòng…): API chưa có nên mình không viết.
- **Lint:** `oxlint` cần bạn cấp quyền nên mình chưa chạy. Prettier đã pass. Bạn chạy `npm run lint` để kiểm tra.

**Lưu ý:** test key dài 1 ký tự dùng key cố định `~`, nên nó xóa booking nào trong DB local đang mang key đó trước khi chạy. Các booking test tạo ra được xóa sau khi chạy xong.

File chưa commit.