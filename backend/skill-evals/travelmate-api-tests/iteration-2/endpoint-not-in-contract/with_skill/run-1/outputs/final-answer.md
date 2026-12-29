Contract xác nhận endpoint này chưa có. Mình dừng ở bước 1 và không viết test.

**Tình trạng**: `GET /bookings?guestEmail=` không nằm trong `docs/api-contract.md`. Contract chỉ có 5 endpoint: `GET /hotels`, `GET /hotels/{id}`, `POST /bookings`, `GET /bookings/{id}` và `POST /bookings/{id}/cancel`. Endpoint này được liệt kê ở mục **"Cần nhóm chốt"** (dòng 207): hiện chỉ xem được từng booking theo mã, và "danh sách booking của một khách" mới là đề xuất, ví dụ `GET /bookings?guestEmail=`.

Mình chưa viết test vì contract chưa chốt các điểm sau. Nếu tự đoán, test sẽ khẳng định hành vi chưa ai quyết định:
- Đường dẫn: contract ghi `/bookings`, còn bạn nhắc `/api/bookings`.
- Dạng response: mảng thuần hay có bọc, ví dụ `{ items: [...] }`.
- Phân trang và sắp xếp.
- Kết quả khi email không có booking: `200` với danh sách rỗng, hay lỗi.
- Mã lỗi khi email sai định dạng hoặc thiếu tham số, và việc có phân biệt hoa/thường (khi tạo booking, server đổi email về chữ thường).
- Quyền truy cập: ai cũng gọi được thì có thể dò email của người khác, nên cần nhóm quyết.

Mình cũng không thêm endpoint vào `src/`, vì việc đó cần nhóm quyết định trước.

**Bước tiếp theo**: bạn chốt các điểm trên trong mục "Cần nhóm chốt", hoặc cho mình biết đề xuất của bạn để mình soạn bản cập nhật contract cho nhóm duyệt. Sau khi contract có endpoint này, mình sẽ viết các case trong `test/bookings.e2e-spec.ts` theo đó. Nếu bạn muốn, mình có thể làm việc đó ngay sau khi bạn chốt.