Mình đã viết `test/bookings.e2e-spec.ts` nhưng chưa chạy được test nào. Lệnh `prettier` và lệnh kiểm tra Supabase local đều đang chờ bạn duyệt. `tsc --noEmit` chạy sạch, không có lỗi kiểu.

File bám theo `docs/api-contract.md` và cùng khuôn với `hotels.e2e-spec.ts`, dùng `createTestApp()` và supertest.

- **Cách tránh đụng seed:**
  - Mỗi test tự đặt phòng với `Idempotency-Key` riêng (`randomUUID()`).
  - Test hủy chỉ hủy booking do chính nó tạo, nên `BK-101` đến `BK-105` không bị đổi.
  - Ngày lấy theo giờ Việt Nam (`daysFromToday`), vì seed và quy tắc "không trước hôm nay" đều tính theo ngày hiện tại.
- **`POST /bookings`:**
  - Tạo thành công đúng dạng Booking, id từ `BK-1002`, `nights` và `totalPrice` do server tính.
  - Tên bị trim, email bị đổi về chữ thường. Check-in hôm nay vẫn được.
  - Idempotency-Key, theo từng dòng trong bảng contract:
    - Gửi lại cùng key và cùng nội dung thì trả 201 với cùng booking.
    - Cùng key mà khác một field thì trả 422 `IDEMPOTENCY_KEY_REUSED`.
    - 5 request song song cùng key chỉ ra một booking.
    - Gửi lại sau khi hủy thì nhận `CANCELLED`.
    - Thiếu key trả `IDEMPOTENCY_KEY_REQUIRED`. Key có khoảng trắng, dài hơn 255 ký tự hoặc có ký tự không phải ASCII trả `VALIDATION_ERROR`. Key đúng 255 ký tự vẫn nhận.
  - `VALIDATION_ERROR` có `details`: thiếu field, sai kiểu, ngày không có thật, tên rỗng hoặc dài quá 100 ký tự, email sai, field lạ như `totalPrice`.
  - `INVALID_STAY_DATES`: check-in trước hôm nay, check-out bằng hoặc trước check-in, và cả hai lỗi cùng lúc cho 2 phần tử `details`.
  - `BAD_REQUEST` khi body không phải JSON, `HOTEL_NOT_FOUND` khi sai mã khách sạn, `NOT_FOUND` khi gọi `GET /bookings`.
- **`GET /bookings/{id}`:**
  - Xem booking seed `BK-101`, `BK-102` và booking đã hủy `BK-105` có `cancelledAt`.
  - Đọc lại booking vừa tạo thì khớp với kết quả lúc tạo.
  - Mã không tồn tại hoặc sai dạng trả `BOOKING_NOT_FOUND`.
- **`POST /bookings/{id}/cancel`:**
  - Hủy trả 200, `status` là `CANCELLED`, `cancelledAt` có giá trị, các field khác giữ nguyên, và `GET` sau đó thấy đúng trạng thái.
  - Hủy lần hai trả 409 và `cancelledAt` không đổi. Hủy `BK-105` trả 409.
  - Hai lệnh hủy song song cho ra đúng một 200 và một 409.
  - Mã không tồn tại trả `BOOKING_NOT_FOUND`, `GET` vào đường dẫn cancel trả `NOT_FOUND`.

Để chạy, bạn cần duyệt hai lệnh đang chờ, rồi chạy `npm run db:start` nếu Supabase local chưa lên, và `npx vitest run --config ./vitest.config.e2e.ts test/bookings.e2e-spec.ts`. Khi chạy lần đầu có thể có test lệch so với server thật. Chỗ dễ lệch nhất là các test về thứ tự kiểm tra và về mã sai dạng như `bk-101`. Nếu có test đỏ, mình sẽ đối chiếu với contract để xem lỗi nằm ở test hay ở API.