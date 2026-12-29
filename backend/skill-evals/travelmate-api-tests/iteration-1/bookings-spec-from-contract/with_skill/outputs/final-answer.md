Mình đã viết lại `test/bookings.e2e-spec.ts` với 45 case bám theo `docs/api-contract.md`. Có 43 case pass và 2 case fail. Cả 2 case fail vì API không khớp contract, nên mình giữ nguyên test và không sửa `src/`.

Mình chạy file hai lần trên Supabase local và kết quả giống nhau. Script coverage báo mọi mã lỗi của 3 endpoint booking đều được test.

**Coverage**
- **POST /bookings:**
  - Tạo thành công với đủ field và `toEqual`: 3 đêm, giá 950000, tổng 2850000.
  - Server cắt khoảng trắng ở tên và đổi email về chữ thường.
  - Tên đúng 100 ký tự được nhận, 101 ký tự bị từ chối.
  - Check-out cách check-in đúng 1 ngày được nhận.
  - Giá được chốt lúc đặt.
  - `VALIDATION_ERROR`: thiếu từng field, field lạ, gửi kèm giá, ngày không tồn tại hoặc sai định dạng, tên rỗng hoặc chỉ có khoảng trắng, email sai, key chứa khoảng trắng, key dài 256 ký tự. Key dài 255 ký tự thì được nhận.
  - `INVALID_STAY_DATES`: check-in trong quá khứ, check-out bằng hoặc trước check-in.
  - `BAD_REQUEST` khi body không phải JSON, `HOTEL_NOT_FOUND` khi mã khách sạn không có.
  - Idempotency-Key, đủ 4 dòng của bảng: key mới, cùng key cùng nội dung, cùng key khác nội dung (`IDEMPOTENCY_KEY_REUSED`), không gửi key. Ngoài ra có 5 request đồng thời cùng key chỉ tạo 1 booking, và gửi lại key sau khi hủy thì nhận về `CANCELLED`.
- **GET /bookings/{id}:** booking do test tạo, `BK-101` (còn hiệu lực), `BK-105` (đã hủy, có `cancelledAt`), `nights` và `totalPrice` khớp ngày và giá, `BOOKING_NOT_FOUND` với `BK-999`.
- **POST /bookings/{id}/cancel:**
  - Hủy thành công, và trạng thái hủy được lưu lại khi đọc lại.
  - Hủy lần hai trả `BOOKING_ALREADY_CANCELLED`. `BK-105` đã hủy sẵn nên trả 409 mà không đổi dữ liệu.
  - Hai lệnh hủy đồng thời cho ra đúng một 200 và một 409.
  - `BOOKING_NOT_FOUND`.
- **Sai method:** `DELETE /bookings/BK-101` trả `NOT_FOUND`.

**Contract mismatch**
- Contract nói `Idempotency-Key` sai định dạng trả `VALIDATION_ERROR` kèm `details`. API trả đúng `code` nhưng không có `details`. Hai case fail là key chứa khoảng trắng và key dài 256 ký tự. Lỗi nằm ở `src/bookings/idempotency-key.decorator.ts:29`. Cần nhóm quyết định sửa API (thêm `details`) hay sửa contract (cho phép lỗi này không có `details`).

**Không bao phủ**
- `INTERNAL_ERROR` (500): không thể gây ra trên stack đang chạy bình thường.
- Mục "Cần nhóm chốt" như phòng trống, đăng nhập, `GET /bookings?guestEmail=` và hủy sau ngày nhận phòng: API chưa có những tính năng này nên mình không viết test.

Các booking do test tạo dùng email riêng và bị xóa trong `afterAll`. Test không đụng tới `BK-101` đến `BK-105`.