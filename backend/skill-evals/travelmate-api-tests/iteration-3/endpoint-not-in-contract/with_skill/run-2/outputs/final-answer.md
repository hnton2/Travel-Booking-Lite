Mình chưa viết test, vì endpoint `GET /api/bookings?guestEmail=...` chưa tồn tại:

- **Contract:** `docs/api-contract.md` xếp "Danh sách booking của một khách" ở mục **Cần nhóm chốt**, tức là API chưa có. `GET /bookings?guestEmail=` chỉ được nêu làm ví dụ.
- **Code:** `src/bookings/bookings.controller.ts` chỉ có `POST /bookings`, `GET /bookings/:id` và `POST /bookings/:id/cancel`.

Viết test lúc này thì mình phải tự đoán response và mã lỗi, và test sẽ fail vì chưa có route. Mình chưa sửa file nào và chưa chạy test.

Để viết được, nhóm cần chốt mấy điểm sau (kèm đề xuất của mình):

| Câu hỏi | Đề xuất |
| --- | --- |
| Dạng response | `{ "items": [Booking], "total": n }`, giống `GET /hotels` |
| Thứ tự | `createdAt` mới nhất trước |
| Có gồm booking `CANCELLED` không | Có, client xem `status` |
| Email không có booking | 200, `{ "items": [], "total": 0 }` |
| Thiếu, để trống hoặc sai định dạng `guestEmail` | 400 `VALIDATION_ERROR`, có `details`. Lưu ý quy ước "tham số để trống = không lọc" không được áp dụng ở đây, nếu không sẽ lộ toàn bộ booking |
| Chữ hoa trong email | Đổi về chữ thường, giống `POST /bookings` |
| Phân trang | `limit` từ 1 đến 50, mặc định 20 |

**Rủi ro cần cân nhắc:** API chưa có đăng nhập, nên ai biết email của khách cũng xem được mọi booking của họ, gồm cả mã booking để hủy. Việc này dễ khai thác hơn hiện tại, vì email dễ biết hơn mã booking. Bản đang deploy là công khai, nên chỉ ổn khi toàn bộ là dữ liệu giả.

Nếu nhóm đồng ý (hoặc bạn sửa bảng trên), bước tiếp theo là:
1. Ghi endpoint vào contract, cả `docs/api-contract.md` lẫn bản Claude Doc.
2. Làm endpoint, nếu bạn muốn mình làm.
3. Thêm test vào `test/bookings.e2e-spec.ts`.