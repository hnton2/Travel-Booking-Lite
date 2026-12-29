Mình đã viết e2e test cho `GET /hotels` và `GET /hotels/:id` trong `test/hotels.e2e-spec.ts`. Cả 40 test đều pass khi chạy với Supabase local và dữ liệu seed.

Chạy bằng `npx vitest run --config ./vitest.config.e2e.ts test/hotels`.

**`GET /hotels`**
- **Shape và thứ tự:** mỗi item có đủ các field theo contract và `pricePerNight` là số nguyên. Amenities nằm trong danh sách seed, và kết quả xếp theo giá rồi đến mã.
- **Ví dụ trong docs:** `?city=da nang&maxPrice=1000000` trả đúng 2 khách sạn (HT-002 rồi HT-001) và `total` = 2.
- **`city`:** `da nang`, `Đà Nẵng`, `nang`, hoa/thường và khoảng trắng hai đầu đều cho cùng kết quả. `ho chi minh` khớp "TP. Hồ Chí Minh". Không khớp thì trả 200 với `{ items: [], total: 0 }`.
- **`minPrice` / `maxPrice`:** cả hai tính cả giá bằng đúng mức đó, dùng được cùng nhau và nhận giá trị 0. Tham số để trống (`?maxPrice=`, `?city=`, `?limit=`) được coi như không lọc.
- **`limit`:** `limit` cắt `items` nhưng `total` vẫn là tổng số khớp, và nó được áp dụng sau khi lọc. Hai biên 1 và 50 đều hợp lệ.
- **Lỗi validation:** `limit=0`, `51`, `-1`, `abc`, `1.5` và `minPrice` / `maxPrice` âm, chữ hoặc số lẻ đều trả 400 `VALIDATION_ERROR` kèm `details`.

**`GET /hotels/:id`**
- Trả đúng toàn bộ field của HT-001, và giống hệt phần tử tương ứng trong danh sách với cả 10 khách sạn.
- `HT-999` trả 404 `HOTEL_NOT_FOUND`, không có `details`, và `message` có chứa id. Id viết thường hoặc chỉ là số (`ht-001`, `1`) cũng trả 404.
- Sai đường dẫn hoặc sai method (`GET /hotel`, `POST /hotels`) trả 404 `NOT_FOUND`.

- **Phụ thuộc seed:** test dựa vào seed hiện tại (10 khách sạn, giá cụ thể). Nếu sửa `supabase/seed.sql` thì phải cập nhật test theo.
- **Tie-break:** seed không có hai khách sạn cùng giá, nên test chỉ kiểm tra thứ tự (giá, mã) trên dữ liệu hiện có và chưa chứng minh được tie-break theo mã. Muốn kiểm chứng thật thì cần seed thêm hai khách sạn cùng giá.
- **Ngoài phạm vi:** contract không nói `minPrice > maxPrice` thì xử lý ra sao, nên mình không viết test cho trường hợp đó.