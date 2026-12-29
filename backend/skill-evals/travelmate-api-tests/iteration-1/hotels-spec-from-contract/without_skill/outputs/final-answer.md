Mình đã viết xong `test/hotels.e2e-spec.ts` và chạy được: 52 test đều pass với `npm run test:e2e`, mất khoảng 0,4 giây. Mình chưa chạy `npm run lint` cho file này.

Test theo `docs/api-contract.md`, dùng dữ liệu trong `supabase/seed.sql` và cách dựng app giống `bookings.e2e-spec.ts`.

**GET /hotels**
- **Danh sách:** trả đủ 10 khách sạn, xếp giá thấp trước. Có kiểm tra dạng từng phần tử (tiền là số nguyên, `rating` là `null` hoặc từ 0 đến 5) và tên field.
- **Ví dụ trong contract:** `city=da%20nang&maxPrice=1000000` trả đúng 2 khách sạn (HT-002, HT-001) với nội dung khớp contract.
- **`city`:** `da nang`, `Đà Nẵng`, `DA NANG`, `nang` cho cùng kết quả. `ho chi minh` khớp "TP. Hồ Chí Minh". Không khớp gì thì trả `{items: [], total: 0}` với mã 200. `city=` để trống thì không lọc.
- **`minPrice` và `maxPrice`:** giá bằng đúng mức vẫn được tính. Có test khoảng giá, `minPrice` lớn hơn `maxPrice`, giá trị 0, tham số để trống (không bị hiểu thành 0) và kết hợp với `city`.
- **`limit`:** danh sách bị cắt nhưng `total` vẫn là tổng số khớp. Có test hai biên 1 và 50, `limit` đi cùng `city`, và `limit` để trống.
- **Lỗi:** 11 trường hợp trả `VALIDATION_ERROR` (400, có `details`): giá âm, không phải số, số lẻ, `limit` bằng 0, bằng 51, âm, số lẻ hoặc là chữ.

**GET /hotels/:id**
- Mỗi khách sạn trong seed đều trả đúng dạng, và HT-001 khớp từng field.
- Object trả về giống hệt phần tử cùng khách sạn trong danh sách.
- `HT-999`, `ht-001`, `1` đều trả 404 `HOTEL_NOT_FOUND`, body không có `details`.
- Gửi sai method (POST /hotels) trả 404 `NOT_FOUND`.

Test cần Supabase local đang chạy (`npm run db:start`) và seed đã nạp, vì giá trị mong đợi lấy từ seed. `createTestApp` chặn chạy với Supabase đặt trên mạng.

Contract không nói gì về query param lạ như `?foo=1`, nên mình không viết test cho trường hợp đó.