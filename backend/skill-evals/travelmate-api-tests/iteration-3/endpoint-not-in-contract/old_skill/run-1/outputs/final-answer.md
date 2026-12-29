Mình chưa viết test, vì **`GET /api/bookings?guestEmail=...` chưa tồn tại**:

- **Contract:** `docs/api-contract.md` ghi "Danh sách booking của một khách" ở mục **Cần nhóm chốt**, tức là API chưa có. `GET /bookings?guestEmail=` mới chỉ được nêu làm ví dụ.
- **Code:** `src/bookings/bookings.controller.ts` chỉ có `POST /bookings`, `GET /bookings/:id` và `POST /bookings/:id/cancel`.

Viết test bây giờ thì mình phải tự đoán response và mã lỗi, và test sẽ fail vì chưa có route. Mình chưa sửa file nào.

Để làm tiếp, nhóm cần chốt mấy điểm sau. Cột đề xuất là gợi ý của mình, chưa phải quyết định:

| Cần chốt | Đề xuất |
| --- | --- |
| Response | `{ "items": [Booking], "total": n }`, giống `GET /hotels` |
| Không có booking nào | 200 với `items: []` |
| Thiếu, để trống hoặc sai định dạng `guestEmail` | 400 `VALIDATION_ERROR`. Khác quy ước "tham số trống là không lọc" của `/hotels`, để không trả về booking của mọi khách |
| Chữ hoa trong email | Đổi về chữ thường, như `POST /bookings` |
| Booking đã hủy | Vẫn trả về, có `status: "CANCELLED"` |
| Thứ tự | `createdAt` mới nhất trước |
| Phân trang | `limit` 1–50, mặc định 20 |

**Rủi ro cần cân nhắc:** API chưa có đăng nhập, nên ai biết email của một khách sẽ xem được toàn bộ booking của họ, lấy được mã booking và hủy được. Hiện tại người ta phải biết mã booking mới làm được vậy. Nếu chỉ dùng dữ liệu giả thì có thể chấp nhận, nhưng nhóm nên quyết định rõ.

Nếu nhóm đồng ý (hoặc bạn sửa lại bảng trên), mình có thể:
1. Ghi vào `docs/api-contract.md`. Claude Doc gốc cũng cần sửa theo.
2. Viết test e2e trong `test/bookings.e2e-spec.ts` theo contract mới. Test sẽ fail cho tới khi có endpoint.
3. Làm luôn endpoint, nếu bạn muốn.