Mình đã viết xong `test/hotels.e2e-spec.ts` và chạy `npm run test:e2e`. Cả 42 test đều qua. Test chạy trên Supabase local đã seed, cùng cách với `bookings.e2e-spec.ts`.

**GET /hotels**
- **Ví dụ trong contract:** `city=da nang&maxPrice=1000000` trả đúng 2 khách sạn, `HT-002` rồi `HT-001`.
- **Dạng dữ liệu:** có đủ các field, `pricePerNight` là số nguyên, `rating` nằm trong 0–5, `amenities` chỉ gồm các giá trị trong contract. Test cũng so sánh toàn bộ object của `HT-001` với dữ liệu seed.
- **Thứ tự:** giá tăng dần, cùng giá thì xếp theo mã.
- **`city`:**
  - `da nang`, `Đà Nẵng`, `nang`, `DA NANG` và `đà nẵng` cho cùng kết quả.
  - `Hồ Chí Minh` và `ho chi minh` đều khớp `TP. Hồ Chí Minh`.
  - `city` để trống được coi như không lọc.
  - Không khớp gì thì trả `{items: [], total: 0}` với mã 200.
- **`minPrice` và `maxPrice`:**
  - Giá bằng đúng mức biên vẫn được tính, và giá lệch biên 1 đồng thì bị loại.
  - Hai tham số kết hợp được với nhau.
  - Giá trị 0 và tham số để trống đều chạy đúng.
  - `minPrice` lớn hơn `maxPrice` trả danh sách rỗng.
- **`limit`:**
  - `items` bị cắt nhưng `total` vẫn là số khách sạn khớp bộ lọc.
  - `limit` được áp dụng sau khi lọc.
  - Hai biên 1 và 50 đều dùng được.
- **Lỗi:** `minPrice`, `maxPrice` hoặc `limit` âm, không phải số hay có phần lẻ, và `limit` ngoài 1–50, đều trả 400 `VALIDATION_ERROR` kèm `details`.

**GET /hotels/:id**
- Dữ liệu trả về giống hệt phần tử cùng mã trong `GET /hotels`.
- Mã không tồn tại như `HT-999` và mã sai định dạng như `ht-001` trả 404 `HOTEL_NOT_FOUND`, không có `details`. Message có chứa mã đã gửi.
- Sai method (`DELETE /hotels/HT-001`) trả 404 `NOT_FOUND`.

**Giới hạn của test**
- Seed chỉ có 10 khách sạn, nên không kiểm chứng được `limit` mặc định là 20. Test chỉ kiểm tra mặc định không cắt dưới 20.
- Test phụ thuộc vào `supabase/seed.sql`. Nếu bạn đổi seed thì phải sửa các mã và giá trong test.