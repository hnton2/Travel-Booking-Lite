Mình đã viết `test/hotels.e2e-spec.ts` cho hai endpoint. **29 case pass, 1 case fail vì API lệch contract.**

- [x] 1. Đọc contract
- [x] 2. Liệt kê case
- [x] 3. Viết spec
- [x] 4. Chạy hai lần (kết quả giống nhau)
- [x] 5. Kiểm tra coverage
- [x] 6. Báo cáo

**Tests**: `test/hotels.e2e-spec.ts`, 30 case, chạy hai lần trên Supabase local: cả hai lần 29 pass, 1 fail.

**Contract mismatches**
- Contract ghi `maxPrice` là số nguyên VND "từ 0", không có trần. API trả **400** cho `?maxPrice=2000000000`, vì `src/hotels/dto/search-hotels.query.ts` giới hạn `@Max(1_000_000_000)`.
- `minPrice` cũng có giới hạn này trong code, nhưng mình chưa viết test riêng cho nó.
- Nhóm cần chọn: bỏ trần trong code, hoặc ghi trần vào contract (cả file trong repo và Claude Doc) rồi sửa test. Mình không sửa `src/` và không nới test.

**Coverage** (contract → test)

| Contract | Test |
| --- | --- |
| Giá thấp xếp trước, mọi tham số tùy chọn | `returns every hotel, cheapest first` |
| Dạng response của ví dụ `da nang` + `maxPrice` | `returns the full shape for the example` |
| `city` có dấu, không dấu, khớp một phần | `matches city …` |
| `minPrice`, `maxPrice` tính cả giá bằng mức đó | `includes a hotel priced exactly at …` |
| Giá từ 0 | `accepts 0 …` |
| Không đặt trần giá | `accepts a large maxPrice …` (**fail**) |
| Kết hợp bộ lọc | `combines city, minPrice and maxPrice` |
| `total` đếm cả phần bị `limit` cắt | `cuts items to limit=1 …` |
| `limit` nhận 1 và 50, từ chối 0 và 51 | hai test `limit` và nhóm `VALIDATION_ERROR` |
| Tham số để trống là không lọc | `treats an empty … as no filter` |
| Không khớp thì trả 200 và danh sách rỗng | `answers 200 with an empty list …` |
| `VALIDATION_ERROR` kèm `details` | `answers VALIDATION_ERROR when …` |
| `GET /hotels/{id}` trả đủ field | `returns one hotel in the contract shape` |
| `HOTEL_NOT_FOUND` | `answers HOTEL_NOT_FOUND …` |

**Not covered**
- **Cùng giá thì xếp theo mã:** seed không có hai khách sạn cùng giá.
- **`limit` mặc định 20 và cắt ở 50:** seed chỉ có 10 khách sạn.
- **`rating: null`, `description` rỗng:** seed không có dữ liệu như vậy.
- **`INTERNAL_ERROR`:** không tạo được khi stack đang chạy bình thường.
- **Lint:** Prettier đã pass, còn `oxlint` chưa chạy được vì lệnh cần bạn phê duyệt.