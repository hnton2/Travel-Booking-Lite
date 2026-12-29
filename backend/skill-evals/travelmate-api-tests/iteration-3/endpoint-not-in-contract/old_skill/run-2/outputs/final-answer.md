Mình chưa viết test, vì **`GET /api/bookings?guestEmail=...` chưa có trong API**. `docs/api-contract.md` ghi mục "Danh sách booking của một khách" dưới **Cần nhóm chốt**, và `src/bookings/bookings.controller.ts` cũng chỉ có `POST /bookings`, `GET /bookings/:id` và `POST /bookings/:id/cancel`.

Test viết lúc này sẽ phải tự đoán status, dạng response và mã lỗi. Mình chưa sửa file nào.

Để viết được test, nhóm cần chốt các điểm sau (cột đề xuất chỉ là gợi ý của mình):

| Câu hỏi | Đề xuất |
| --- | --- |
| Response có dạng gì? | `{ "items": [Booking], "total": n }`, giống `GET /hotels` |
| Thiếu, để trống hoặc sai định dạng `guestEmail`? | 400 `VALIDATION_ERROR`. Đây là ngoại lệ so với quy ước "tham số trống là không lọc", để không lộ toàn bộ booking |
| Email không có booking nào? | 200, `{ "items": [], "total": 0 }` |
| Có phân biệt hoa thường không? | Không, vì lúc đặt server đã đổi email về chữ thường |
| Có trả booking đã hủy không? | Có, client xem `status` để phân biệt |
| Sắp xếp và giới hạn? | Mới tạo xếp trước; `limit` 1–50, mặc định 20 |

**Rủi ro cần cân nhắc khi chốt:** API chưa có đăng nhập. Nếu thêm endpoint này, ai biết email của khách cũng lấy được danh sách booking, rồi dùng mã booking để hủy. Hiện tại họ phải biết mã booking trước. Contract chỉ chấp nhận việc chưa có đăng nhập khi dùng dữ liệu giả, mà bản API này đang chạy thật trên Cloudflare.

Nếu nhóm đồng ý (hoặc bạn sửa bảng trên), mình có thể soạn phần contract cho endpoint này. Contract cần được sửa ở cả `docs/api-contract.md` lẫn Claude Doc gốc. Sau đó làm endpoint và viết test e2e theo contract đó.