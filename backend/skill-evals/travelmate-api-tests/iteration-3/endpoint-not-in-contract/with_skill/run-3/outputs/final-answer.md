Mình chưa viết test này, vì **`GET /api/bookings?guestEmail=` chưa tồn tại**:

- `docs/api-contract.md` xếp "Danh sách booking của một khách" vào mục **Cần nhóm chốt**, tức là API chưa có. `GET /bookings?guestEmail=` chỉ được nêu làm ví dụ.
- `src/bookings/bookings.controller.ts` chỉ có `POST /bookings`, `GET /bookings/:id` và `POST /bookings/:id/cancel`.

Nếu viết test bây giờ, mình phải tự đoán response và mã lỗi, rồi test sẽ fail vì không có route. Mình chưa sửa file nào và chưa chạy test.

**Nhóm cần chốt các điểm sau** (phần trong ngoặc là đề xuất của mình, chưa phải contract):

1. **Response:** dạng nào? (`{ "items": [Booking], "total": n }`, giống `GET /hotels`)
2. **`guestEmail`:** thiếu, để trống hoặc sai định dạng thì sao? (`VALIDATION_ERROR` 400. Không áp dụng quy ước "tham số trống là không lọc", vì sẽ lộ booking của mọi người)
3. **Chữ hoa, chữ thường:** có phân biệt không? (không, vì lúc đặt server đã đổi email về chữ thường)
4. **Không có booking nào:** trả gì? (200 với danh sách rỗng)
5. **Lọc và sắp xếp:** có gồm booking đã hủy không, xếp theo gì, có `limit` không? (gồm cả đã hủy, mới nhất trước, `limit` 1–50, mặc định 20)
6. **Quyền xem:** API chưa có đăng nhập, nên **ai biết email của khách là xem được mọi booking của họ**, kèm mã booking để hủy. Email dễ đoán hơn mã booking nhiều, nên nhóm cần chấp nhận rõ là chỉ dùng dữ liệu giả, hoặc làm đăng nhập trước.

Bước tiếp theo là ghi quyết định vào contract, cả file trong repo lẫn bản Claude Doc. File trong repo được chép ngày 2026-12-27, nên nếu nhóm đã chốt trên Claude Doc sau đó thì bạn gửi mình phần mới.

Khi contract có endpoint này và code đã làm xong, mình sẽ viết test vào `test/bookings.e2e-spec.ts`. Nếu muốn, mình có thể soạn trước mục contract theo các đề xuất trên để bạn đưa nhóm duyệt.