Mình chưa viết test, vì **`GET /api/bookings?guestEmail=...` chưa tồn tại**:

- `docs/api-contract.md` xếp "Danh sách booking của một khách" vào mục **Cần nhóm chốt**, tức là API chưa có. `GET /bookings?guestEmail=` chỉ được nêu làm ví dụ.
- `src/bookings/bookings.controller.ts` chỉ có `POST /bookings`, `GET /bookings/:id` và `POST /bookings/:id/cancel`.

Nếu viết test bây giờ, mình sẽ phải tự đặt ra response và mã lỗi, và test sẽ fail vì chưa có route. Mình cũng chưa sửa file nào.

**Để làm tiếp, nhóm cần chốt mấy điểm sau.** Cột đề xuất là gợi ý của mình, chưa phải contract:

| Câu hỏi | Đề xuất |
| --- | --- |
| Dạng response | `{ "items": [Booking], "total": n }`, giống `GET /hotels` |
| Thứ tự | `createdAt` mới nhất trước, trùng thì xếp theo `id` |
| Có trả booking `CANCELLED` không | Có, client xem `status` |
| Thiếu `guestEmail`, để trống hoặc sai định dạng | 400 `VALIDATION_ERROR`. Không coi để trống là "không lọc" như `/hotels`, vì sẽ lộ toàn bộ booking |
| Chữ hoa, chữ thường | Không phân biệt, vì lúc đặt server đã đổi email về chữ thường |
| Email không có booking | 200 `{ "items": [], "total": 0 }` |
| Giới hạn số kết quả | `limit` 1–50, mặc định 20 |

**Rủi ro cần cân nhắc khi chốt:** API chưa có đăng nhập, nên ai biết email của khách sẽ xem được mọi booking của người đó, lấy được mã booking và hủy được. Hiện tại phải biết mã booking mới làm được việc này. Nếu chỉ dùng dữ liệu giả thì có thể chấp nhận, nhưng nên ghi rõ trong contract.

Khi nhóm chốt xong, bạn cập nhật contract ở cả Claude Doc và file trong repo (mình có thể soạn đoạn đó). Sau đó mình viết test vào `test/bookings.e2e-spec.ts`. Nếu bạn muốn mình làm luôn endpoint thì cũng được, chỉ cần bạn xác nhận các điểm trên.