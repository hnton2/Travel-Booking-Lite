Mình đã viết lại `test/bookings.e2e-spec.ts` cho ba API đặt phòng, xem và hủy booking. Cả 44 ca pass ở cả hai lần chạy, trên Supabase local.

**Tests**: `test/bookings.e2e-spec.ts`, 44 ca, chạy hai lần, cả hai lần pass.

**Coverage** (mọi mã lỗi trong contract đều có ca kiểm tra):
- **`POST /bookings`**: kiểm tra đủ dạng body theo contract (nights, giá chốt, tổng tiền, `cancelledAt: null`).
  - Có ca kiểm tra trim `guestName` và lowercase email, `guestName` đúng 100 ký tự và lưu trú 1 đêm.
  - `VALIDATION_ERROR` có `details` cho từng field thiếu, field lạ như giá, email sai, tên rỗng hoặc 101 ký tự, ngày sai định dạng, ngày không tồn tại (`2099-02-30`) và `Idempotency-Key` sai định dạng.
  - `INVALID_STAY_DATES` kiểm tra check-in quá khứ, check-out bằng hoặc trước check-in, và cả hai lỗi cùng lúc (`details` có 2 phần tử).
  - Có thêm `HOTEL_NOT_FOUND`, `BAD_REQUEST` (JSON hỏng) và `NOT_FOUND` (sai method).
- **Idempotency-Key**: có đủ 4 dòng của bảng contract.
  - Key mới tạo booking mới.
  - Gửi lại cùng key và cùng nội dung trả lại đúng booking cũ.
  - Cùng key nhưng nội dung khác trả 422.
  - Thiếu key trả 400.
  - Gửi lại key sau khi booking đã hủy nhận `CANCELLED`.
  - 5 request song song cùng key chỉ tạo đúng 1 booking.
- **`GET /bookings/{id}`**: booking vừa tạo, `BK-101` (CONFIRMED), `BK-105` (CANCELLED, có `cancelledAt`) và `BK-999` trả `BOOKING_NOT_FOUND`.
- **`POST /bookings/{id}/cancel`**:
  - Hủy thành công trả 200 với `cancelledAt` được set, và trạng thái giữ nguyên ở lần xem sau.
  - Hủy lần hai trả 409.
  - Hủy `BK-105` (đã hủy sẵn) trả 409.
  - Id không có trả 404.
  - Hai lệnh hủy song song cho ra đúng một 200 và một 409.
  - Giá đã chốt không đổi sau khi hủy.

**Contract mismatches**: không có.

**Not covered**:
- `INTERNAL_ERROR`: không tạo được lỗi 500 khi stack đang chạy bình thường.
- Mọi mục trong "Cần nhóm chốt" (phòng trống, danh sách booking theo khách, giới hạn hủy sau ngày nhận phòng) vì API chưa có.

Test dùng email riêng của file này, ngày lưu trú năm 2099, và xóa booking của nó trong `afterAll`. Các booking seed `BK-101` đến `BK-105` chỉ được đọc, không bị sửa hay hủy.