Theo skill, mình dừng lại ở bước 1: endpoint này **chưa có trong contract**, nên mình chưa viết test.

`docs/api-contract.md` mô tả 5 endpoint: `GET /hotels`, `GET /hotels/{id}`, `POST /bookings`, `GET /bookings/{id}` và `POST /bookings/{id}/cancel`. Ngoài ra có `GET /health`. Riêng `GET /bookings?guestEmail=` nằm ở mục **"Cần nhóm chốt"**, dòng 207. Mục này ghi: "Hiện chỉ xem được từng booking theo mã", và đề xuất endpoint này cho tình huống 2 tuần 3.

Vì vậy mình không có gì để kiểm tra các điểm sau:
- Đường dẫn: là `/bookings` hay `/api/bookings` (contract không có tiền tố `/api`).
- Định dạng body trả về: mảng trần hay `{ items, total }`.
- So khớp email: có phân biệt hoa/thường hay không. `POST` đang đổi email về chữ thường.
- Khi không có booking nào, hoặc thiếu hay sai định dạng `guestEmail`: trả về gì, mã lỗi nào.
- Có phân trang hay lọc theo thành phố hay không.

Nếu mình tự đoán các điểm này rồi viết test, test hoặc fail, hoặc dẫn đến việc code endpoint mà nhóm chưa quyết định. Mình cũng không thêm endpoint vào `src/`.

Bạn chọn một trong hai hướng:
1. **Nhóm chốt contract trước.** Bạn hoặc nhóm bổ sung mục `GET /bookings?guestEmail=` vào `docs/api-contract.md`, gồm đường dẫn, dạng response, các mã lỗi và quy tắc so khớp email. Sau đó mình viết test e2e trong `test/bookings.e2e-spec.ts` theo contract đó.
2. **Mình soạn bản đề xuất contract.** Mình viết sẵn một đoạn contract để nhóm duyệt, chưa đụng vào code hay test. Khi nhóm đồng ý thì mình viết test.

Bạn muốn theo hướng nào?