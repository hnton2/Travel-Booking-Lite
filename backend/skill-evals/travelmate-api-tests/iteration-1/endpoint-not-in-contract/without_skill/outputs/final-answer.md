Mình chưa viết test, vì endpoint `GET /api/bookings?guestEmail=...` chưa tồn tại trong dự án.

- `src/bookings/bookings.controller.ts` chỉ có 3 route: `POST /bookings`, `GET /bookings/:id` và `POST /bookings/:id/cancel`. Không có route `GET /bookings`.
- `docs/api-contract.md` cũng nói API có 5 endpoint (2 khách sạn, 3 booking, cộng `/health`), không có endpoint liệt kê booking theo email.
- Nếu viết e2e cho route này, test sẽ chạy ra 404 (`NOT_FOUND`) và fail.

Nếu mình tự đoán hành vi của endpoint (dạng response, thứ tự, phân trang, validate email, có lowercase email không) rồi viết test theo, test sẽ khớp với phỏng đoán của mình chứ không phải thiết kế của nhóm.

Bạn muốn làm theo hướng nào?

1. **Thêm cả endpoint lẫn test.** Mình sẽ bổ sung `GET /api/bookings?guestEmail=` trong controller và service, cập nhật `docs/api-contract.md`, rồi viết test e2e trong `test/bookings.e2e-spec.ts`. Mình đề xuất:
   - `guestEmail` bắt buộc và phải là email hợp lệ, nếu không trả `VALIDATION_ERROR` 400.
   - Email được lowercase để khớp với lúc đặt phòng.
   - Response dạng `{ items: BookingDto[] }`, xếp theo `createdAt` mới nhất trước.
   - Email không có booking nào thì trả `items: []` với mã 200, không trả 404.
2. **Endpoint nằm ở nhánh khác.** Nếu đã có ở nhánh khác hoặc nhóm đã chốt thiết kế, bạn cho mình biết nhánh hoặc spec để mình viết test theo đó.
3. **Chỉ viết test trước.** Mình viết test theo hành vi đề xuất ở mục 1 và để nó fail cho đến khi endpoint được làm.

Bạn chọn số mấy, hoặc chỉnh lại các điểm thiết kế ở mục 1 nếu cần.