Mình đã viết `test/hotels.e2e-spec.ts`. Cả 37 test đều pass với Supabase local và dữ liệu seed.

Test lấy `docs/api-contract.md` làm chuẩn, đối chiếu với dữ liệu trong `supabase/seed.sql`. Chạy bằng `npm run test:e2e -- test/hotels.e2e-spec.ts`.

**GET /hotels**
- **Thứ tự và dạng dữ liệu:** trả đủ 10 khách sạn, giá thấp xếp trước. Mỗi item có đủ 8 field đúng kiểu, `pricePerNight` là số nguyên và `rating` nằm trong 0–5 hoặc là `null`.
- **Ví dụ trong contract:** `city=da nang&maxPrice=1000000` trả đúng `HT-002`, `HT-001` và `total: 2`.
- **`city`:**
  - `da nang`, `Đà Nẵng`, `nang` và `DA NANG` cho cùng kết quả.
  - `ho chi minh` khớp được `TP. Hồ Chí Minh`.
  - Không khớp gì thì trả `{items: [], total: 0}` với mã 200.
  - `city=` để trống thì không lọc.
- **`minPrice` / `maxPrice`:**
  - Giá đúng bằng mức lọc vẫn được tính, ở cả hai phía.
  - Giá trị 0 hợp lệ.
  - Khi `minPrice` lớn hơn `maxPrice` thì trả danh sách rỗng.
  - Tham số để trống thì không lọc.
  - Kết hợp được với `city`.
- **`limit`:**
  - `limit` cắt `items` nhưng `total` vẫn là số khớp đầy đủ.
  - `limit` áp dụng sau khi lọc.
  - Hai biên 1 và 50 đều chạy được.
  - `limit=` để trống thì dùng mặc định.
- **Lỗi:** 11 giá trị sai (`limit=0/51/-1/1.5/abc`, `minPrice` và `maxPrice` âm, thập phân hoặc chữ) đều trả 400 `VALIDATION_ERROR`, kèm `details` là mảng chuỗi.

**GET /hotels/:id**
- Trả đúng toàn bộ field của `HT-001`.
- Object trả về giống hệt item tương ứng trong danh sách, kiểm tra cho cả 10 khách sạn.
- Mã không tồn tại như `HT-999` hoặc `1` trả 404 `HOTEL_NOT_FOUND`. Body có `message` nhắc đến mã đã gửi và không có `details`.

**Giới hạn của test**
- Test phụ thuộc vào dữ liệu seed hiện tại, ví dụ giá và thứ tự của 10 khách sạn. Nếu bạn đổi `seed.sql` thì phải sửa test theo.
- Contract không nói rõ vài tình huống nên mình không viết test cho chúng: query param lạ trên `/hotels`, mã khách sạn viết thường (`ht-001`), và `minPrice` hoặc `maxPrice` vượt 1 tỷ. Code có giới hạn trên 1 tỷ cho giá nhưng contract không nhắc tới. Nếu nhóm muốn chốt các điểm này thì nên ghi vào contract trước, rồi mình thêm test.
- Mình chưa kiểm tra bản đã deploy trên Cloudflare. Test chỉ chạy với app Nest và Supabase local.