**Tests**: `test/hotels.e2e-spec.ts`, 35 cases. Chạy 2 lần, cả 2 lần đều pass 35/35. Không phải sửa vòng nào.

**Coverage** (mỗi mục trong contract → test):
- Thành công, `GET /hotels`: trả đủ 10 khách sạn, xếp giá thấp trước, đúng các field → "returns every hotel with the full shape, cheapest first".
- Ví dụ trong contract `city=da nang&maxPrice=1000000` → 2 khách sạn, HT-002 rồi HT-001 → "the contract example…".
- `city` không phân biệt dấu và hoa thường, khớp một phần (`da nang`, `Đà Nẵng`, `nang`, `ĐÀ NẴNG`) → "city=%s ignores accents…". Có thêm một case cho `Hồ Chí Minh`.
- `minPrice` và `maxPrice` tính cả đúng mức giá → 3 case: `minPrice=950000`, `maxPrice=550000`, và `minPrice=maxPrice=780000`.
- `minPrice=0` và `maxPrice=0` được chấp nhận.
- `limit` nhận 1 và 50. `total` là số khớp bộ lọc, không bị `limit` cắt.
- Không khớp gì (`city=Atlantis`, hoặc `minPrice` lớn hơn `maxPrice`) → `{ items: [], total: 0 }` với mã 200.
- Tham số để trống (`?city=&minPrice=&maxPrice=&limit=`) coi như không lọc.
- `VALIDATION_ERROR` (400, kèm `details` là mảng chuỗi) → 10 case: `limit` bằng 0, 51, -1, `abc`, 1.5; `minPrice` bằng -1, `abc`, 1.5; `maxPrice` bằng -1, `abc`.
- `GET /hotels/:id`: trả đúng dạng của một phần tử trong `items` (HT-001, HT-010), và giống phần tử cùng id trong danh sách.
- `HOTEL_NOT_FOUND` (404, không có `details`) → `HT-999` và `1`.
- `NOT_FOUND` (404) → sai đường dẫn (`/api/hotel`) và sai method (`DELETE /hotels/HT-001`).
- Script `contract-coverage.mjs`: hai endpoint này đã có đủ mọi error code mà contract liệt kê.

**Contract mismatches**: không có. API đã deploy trong repo khớp contract ở mọi case trên.

**Not covered**:
- Thứ tự "cùng giá thì xếp theo mã": dữ liệu seed không có hai khách sạn cùng giá, nên chưa kiểm được. Muốn kiểm thì phải thêm dữ liệu seed.
- `limit` mặc định là 20: seed chỉ có 10 khách sạn, nên chỉ kiểm được là kết quả không vượt quá 20.
- `INTERNAL_ERROR`: không tạo được lỗi này khi stack local chạy bình thường.
- Tham số query lạ như `?foo=1`: contract chỉ nói "field lạ" cho body của booking, không nói về query, nên mình không đoán.

Mình chưa commit gì. File mới nằm ở `test/hotels.e2e-spec.ts`. `test/bookings.e2e-spec.ts` đã có sẵn nên mình không động tới.