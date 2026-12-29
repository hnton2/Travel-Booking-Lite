Mình đã viết e2e test cho cả hai endpoint. Có **một chỗ API không đúng contract**: `GET /hotels` từ chối giá lớn hơn 1.000.000.000, trong khi contract không đặt giới hạn trên.

- [x] 1. Đọc contract
- [x] 2. Liệt kê case
- [x] 3. Viết spec
- [x] 4. Chạy 2 lần
- [x] 5. Kiểm tra coverage
- [x] 6. Báo cáo

**Tests**: `test/hotels.e2e-spec.ts`, 35 case, chạy 2 lần, cả hai lần **33 pass, 2 fail** (hai case fail là chỗ lệch nói trên).

**Coverage**:
- Thứ tự giá thấp trước → `returns every hotel, cheapest first…`
- Dạng response và `total` → `returns items in the contract shape with the total`
- `city` có dấu, không dấu, khớp một phần → `matches city … with or without accents…`
- `city` có dấu câu (TP. Hồ Chí Minh) → `matches city … regardless of punctuation`
- `minPrice`, `maxPrice` tính cả giá bằng đúng mức → `includes a price equal to…`
- Kết hợp nhiều bộ lọc → `combines city, minPrice and maxPrice`
- Giá từ 0 → `accepts 0 as a price bound`
- Tham số để trống → `treats an empty … as no filter`
- `limit` cắt danh sách, `total` vẫn đếm đủ → `cuts items at limit=1…`
- `limit=50` → `accepts limit=50`
- Không khớp gì → `returns 200 with an empty list…`
- `VALIDATION_ERROR` và `details` (gồm `limit` 0 và 51, field lạ) → `answers VALIDATION_ERROR for ?…`
- Chi tiết khách sạn → `returns hotel $id`
- `HOTEL_NOT_FOUND` → `answers HOTEL_NOT_FOUND for id …`

**Contract mismatches**:
- Contract ghi `minPrice`, `maxPrice` là số nguyên "Từ 0"; API trả **400** cho `2000000000` (cả hai tham số). Nguyên nhân là `@Max(1_000_000_000)` trong `src/hotels/dto/search-hotels.query.ts`.

Mình không sửa `src/` và không nới test, vì nhóm cần chọn một trong hai:
- **Giữ giới hạn:** ghi thêm vào contract (cả Claude Doc lẫn `docs/api-contract.md`), rồi đổi hai case này thành chờ `VALIDATION_ERROR`. Mình nghiêng về cách này, vì giá phòng trên 1 tỷ đồng một đêm khó có thật.
- **Bỏ giới hạn:** xoá `@Max` trong code. Cần kiểm tra thêm với số rất lớn, vì cột giá trong database là `integer`.

**Not covered**:
- `limit` mặc định 20: seed chỉ có 10 khách sạn.
- Cùng giá thì xếp theo mã: seed không có hai khách sạn cùng giá.
- `rating: null` và `description` rỗng: seed không có dữ liệu như vậy.
- Lint: lệnh `oxlint` cần bạn cấp quyền nên chưa chạy. Prettier đã pass.

Ba mục đầu muốn test được thì phải thêm khách sạn vào bảng dùng chung, nên mình không làm.