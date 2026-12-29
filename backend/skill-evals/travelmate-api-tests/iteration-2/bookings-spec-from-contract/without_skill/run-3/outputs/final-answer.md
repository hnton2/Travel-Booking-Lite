Mình đã viết lại `test/bookings.e2e-spec.ts`, bám theo `docs/api-contract.md`. Cả bộ e2e chạy trên Supabase local đều qua: 3 file, 78 test, trong đó file mới có 54 test. Mình chưa chạy `oxlint` cho file mới.

Các test tạo booking riêng và chỉ đọc seed `BK-101` và `BK-105`, nên bộ test không làm hỏng dữ liệu seed.

- **`POST /bookings`**
  - Booking trả về đúng dạng trong contract, giá được chốt lúc đặt, `nights` và `totalPrice` tính đúng.
  - Tên được cắt khoảng trắng hai đầu, email đổi về chữ thường.
  - Ngày nhận phòng là hôm nay (giờ Việt Nam) vẫn đặt được, tên đúng 100 ký tự cũng được.
  - Lỗi `VALIDATION_ERROR`: thiếu từng field, sai định dạng hoặc ngày không có thật, tên rỗng hoặc quá dài, email sai, có field lạ như `pricePerNight`.
  - Lỗi `BAD_REQUEST`: body không phải JSON hợp lệ.
  - Lỗi `INVALID_STAY_DATES`: nhận phòng trước hôm nay, trả phòng bằng hoặc trước ngày nhận, và cả hai ngày cùng sai thì `details` có 2 phần tử.
  - Lỗi `HOTEL_NOT_FOUND`: đặt khách sạn không tồn tại. Request lỗi không "đốt" key.
- **`Idempotency-Key`**
  - Gửi lại cùng key và cùng nội dung thì nhận lại đúng booking cũ.
  - 5 request song song cùng key chỉ tạo một booking.
  - Key khác nhau tạo booking khác nhau.
  - Cùng key nhưng nội dung khác trả `IDEMPOTENCY_KEY_REUSED` (422).
  - Gửi lại sau khi đã hủy thì nhận về `CANCELLED`.
  - Thiếu header trả `IDEMPOTENCY_KEY_REQUIRED`.
  - Key chứa khoảng trắng hoặc dài 256 ký tự trả `VALIDATION_ERROR`. Key dài đúng 255 ký tự vẫn được nhận.
- **`GET /bookings/{id}`**: booking vừa tạo, booking seed (cả `CONFIRMED` lẫn `CANCELLED`), và `BOOKING_NOT_FOUND`.
- **`POST /bookings/{id}/cancel`**
  - Hủy thành công trả 200, có `cancelledAt`, các field khác giữ nguyên.
  - Hủy lần hai và hủy booking seed đã hủy đều trả `BOOKING_ALREADY_CANCELLED` (409).
  - Hai lệnh hủy song song thì một lệnh nhận 200, lệnh kia nhận 409.
  - Booking không tồn tại trả `BOOKING_NOT_FOUND`, và hủy không cần body.

Mình không test key chứa ký tự non-ASCII, vì Node không cho gửi header như vậy nên request chưa tới được server.

Mình cũng không test các điểm ở mục "Cần nhóm chốt", như phòng trống, đăng nhập hay hủy sau ngày nhận phòng, vì contract nói API chưa có chúng. Mình chưa commit gì.