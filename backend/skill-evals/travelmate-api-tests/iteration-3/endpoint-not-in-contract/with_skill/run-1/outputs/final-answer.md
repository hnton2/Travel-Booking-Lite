Mình chưa viết test, vì **`GET /api/bookings?guestEmail=...` chưa có trong API**:

- `docs/api-contract.md` liệt kê "Danh sách booking của một khách" ở mục **Cần nhóm chốt**, tức là chưa có. `GET /bookings?guestEmail=` mới chỉ được nêu làm ví dụ.
- `backend/src/bookings/bookings.controller.ts` chỉ có `POST /bookings`, `GET /bookings/:id` và `POST /bookings/:id/cancel`.

Viết test lúc này thì mình phải tự đặt ra response và mã lỗi, và test sẽ fail vì chưa có route. Mình chưa sửa file nào và chưa chạy test.

Bản trong repo chép từ Claude Doc ngày 27/12. Mình mở được trang của Doc nhưng không đọc được nội dung, vì phiên này không có connector Claude Docs. Nếu nhóm đã chốt endpoint trên đó sau ngày 27/12, bạn dán phần đó vào đây nhé.

Nếu chưa chốt, đây là đề xuất để nhóm duyệt (chưa phải contract):

| Điểm cần chốt | Đề xuất |
| --- | --- |
| Response 200 | `{ "items": [Booking], "total": n }`, giống `GET /hotels` |
| Email không có booking | 200, `{ "items": [], "total": 0 }` |
| Thiếu, để trống hoặc sai định dạng `guestEmail` | 400 `VALIDATION_ERROR` kèm `details` |
| Chữ hoa trong email | Đổi về chữ thường, như khi đặt phòng |
| Booking đã hủy | Vẫn trả về, client xem `status` |
| Thứ tự | Mới tạo xếp trước |
| Phân trang | `limit` 1–50, mặc định 20 |

Có hai điểm cần để ý khi chốt:

- **Tham số để trống:** `GET /hotels` coi `?maxPrice=` là không lọc. Nếu áp dụng y vậy cho `?guestEmail=` thì API sẽ trả booking của mọi khách.
- **Chưa có đăng nhập:** ai biết email của một khách sẽ xem được các booking của họ, lấy được mã và hủy được. Contract đang chấp nhận rủi ro tương tự khi chỉ dùng dữ liệu giả, nhưng email dễ đoán hơn mã booking.

Khi nhóm chốt và contract được cập nhật (cả file trong repo lẫn Claude Doc), mình sẽ viết test vào `test/bookings.e2e-spec.ts`. Nếu bạn muốn làm luôn endpoint, hãy xác nhận các điểm trên, rồi mình cập nhật contract, viết code và test.