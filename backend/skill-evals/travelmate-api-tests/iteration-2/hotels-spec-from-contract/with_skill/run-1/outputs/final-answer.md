Mình đã viết xong `test/hotels.e2e-spec.ts` (34 case). Cả hai lần chạy đều pass, nên API khớp contract ở mọi chỗ mình kiểm tra.

**Tests**: `test/hotels.e2e-spec.ts`, 34 case, chạy 2 lần trên Supabase local, cả hai lần đều pass.

**Coverage**:
- Mã lỗi `VALIDATION_ERROR` của `GET /hotels` có test, và `details` là mảng chuỗi không rỗng. Mình kiểm tra 11 giá trị sai: `limit` 0, 51, -1, `abc`, 1.5, và `minPrice`/`maxPrice` -1, `abc`, 1.5.
- Mã lỗi `HOTEL_NOT_FOUND` của `GET /hotels/{id}` có test, với `HT-999`. Script `contract-coverage.mjs` báo cả hai mã lỗi của hai endpoint này đều đã được assert.
- Danh sách trả đủ 10 khách sạn với `total`, xếp giá thấp trước, mỗi phần tử đúng dạng.
- Ví dụ trong contract (`city=da nang&maxPrice=1000000`) trả 2 khách sạn, đúng thứ tự `HT-002` rồi `HT-001`, so sánh toàn bộ body bằng `toEqual`.
- Lọc `city` không phân biệt dấu và hoa thường, khớp một phần: `da nang`, `Đà Nẵng`, `nang`, `DA NANG`. `TP Hồ Chí Minh` khớp được `TP. Hồ Chí Minh`.
- `minPrice` và `maxPrice` tính cả giá bằng đúng mức đó. Mình thử đúng mức, lệch 1 đồng, giá trị 0 và khoảng giá kết hợp.
- Tham số để trống (`city=&minPrice=&maxPrice=&limit=`) được coi như không lọc.
- `limit` nhận 1 và 50. `limit=3` cắt danh sách nhưng `total` vẫn là 10.
- Không khớp gì thì trả 200 với `{items: [], total: 0}`.
- `GET /hotels/HT-001` đúng dạng, và giống hệt phần tử cùng id trong danh sách.
- Gọi sai method (`DELETE /hotels/HT-001`) trả `NOT_FOUND`.

**Contract mismatches**: không có.

**Not covered**:
- "Cùng giá thì xếp theo mã": seed không có hai khách sạn cùng giá. Muốn test thì phải thêm dữ liệu vào seed.
- Mặc định `limit` là 20 và việc cắt tại 20: seed chỉ có 10 khách sạn nên không phân biệt được.
- `INTERNAL_ERROR`: không tạo ra được trên stack bình thường.
- `minPrice` lớn hơn `maxPrice`: contract không nói gì nên mình không đoán. Đây có thể là một mục để nhóm chốt.

Mình không sửa gì trong `src/`.