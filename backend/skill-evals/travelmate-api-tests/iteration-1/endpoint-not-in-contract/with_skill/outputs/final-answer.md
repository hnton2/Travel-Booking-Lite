Mình chưa viết test, vì endpoint này chưa có trong contract.

`GET /bookings?guestEmail=` hiện nằm ở mục "Cần nhóm chốt" của `docs/api-contract.md:207`. Contract ghi rằng hiện chỉ xem được từng booking theo mã, và danh sách theo email mới là một đề xuất cho tình huống 2 ở tuần 3. Contract chưa nói gì về các điểm sau:
- status code và body trả về (mảng trần hay có bọc, có phân trang không);
- thứ tự sắp xếp;
- kết quả khi email không có booking nào (200 với mảng rỗng, hay 404);
- việc email có được chuẩn hóa về chữ thường như lúc tạo booking không;
- mã lỗi khi thiếu hoặc sai định dạng email.

Nếu mình tự đoán các điểm này, test sẽ fail hoặc khiến team build endpoint theo một thiết kế chưa ai chốt. Mình cũng không thêm endpoint vào `src/` để test pass.

Bạn có thể chọn một trong hai hướng:
1. **Chốt contract trước.** Bạn hoặc team bổ sung một mục `GET /bookings` vào contract, gồm query, response, các mã lỗi và quy tắc về email. Mình có thể soạn bản đề xuất để team duyệt. Sau khi contract được duyệt, mình viết test trong `test/bookings.e2e-spec.ts`.
2. **Bạn đã có quyết định.** Nếu team đã chốt, bạn cho mình các điểm trên và mình cập nhật contract cùng lúc với test. Contract vẫn phải được team duyệt.

Bạn muốn đi theo hướng nào?