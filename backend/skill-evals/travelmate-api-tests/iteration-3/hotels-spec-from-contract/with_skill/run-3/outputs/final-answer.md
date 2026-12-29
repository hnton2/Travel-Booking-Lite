Mình đã viết `test/hotels.e2e-spec.ts`. API **chưa khớp hoàn toàn** với contract: 32 case pass, 2 case fail.

**Tests**: `test/hotels.e2e-spec.ts`, 34 case, chạy hai lần trên Supabase local với kết quả giống nhau (32 pass, 2 fail).

**Lệch contract**
- Contract ghi `minPrice` và `maxPrice` là số nguyên VND "Từ 0", không có mức trần. API trả 400 khi gửi `2000000000`, do có `@Max(1_000_000_000)` trong `src/hotels/dto/search-hotels.query.ts`.
- Nhóm cần chọn: ghi mức trần này vào contract (cả bản trong repo và Claude Doc), hoặc bỏ `@Max`. Mình nghiêng về ghi vào contract, vì giá trên 1 tỷ một đêm không có ý nghĩa thực tế. Khi đó sửa 2 case này thành mong đợi `VALIDATION_ERROR`.
- Mình giữ nguyên test và không sửa `src/`.

**Coverage**

| Mục trong contract | Test |
| --- | --- |
| Giá thấp xếp trước, không lọc | `returns every hotel, cheapest first…` |
| Dạng response và ví dụ `da nang` + `maxPrice` | `returns the full hotel shape…` |
| `city` có dấu, không dấu, khớp một phần | `matches city … partially`, `…has punctuation` |
| `minPrice`, `maxPrice` tính cả biên | `includes a price equal to…`, `combines…`, `accepts 0…` |
| Giá không có mức trần | `accepts a very large integer…` (**fail**) |
| Tham số để trống | `does not filter on an empty %s` |
| `limit` 1 và 50, `total` khi bị cắt | `cuts items at limit=1…`, `accepts limit=50` |
| Không khớp gì | `answers 200 with an empty list…` |
| `VALIDATION_ERROR` (gồm `limit` 0 và 51, tham số lạ) | `answers VALIDATION_ERROR for a %s` |
| `GET /hotels/{id}` | `returns one hotel…` |
| `HOTEL_NOT_FOUND` | `answers HOTEL_NOT_FOUND…` |

Script coverage xác nhận cả hai mã lỗi của phần khách sạn đều đã được assert.

**Chưa test được** (seed không có dữ liệu phù hợp):
- `limit` mặc định 20: seed chỉ có 10 khách sạn.
- Cùng giá thì xếp theo mã: không có hai khách sạn cùng giá.
- `rating` bằng `null` và `description` rỗng: không có khách sạn nào như vậy.

Muốn test các mục này thì cần thêm dữ liệu vào seed, hoặc cho test tự tạo rồi xóa khách sạn. Cách thứ hai có thể làm sai các test khác đang đếm đúng 10 khách sạn.

Prettier pass. Lệnh lint chưa chạy vì cần bạn cấp quyền; bạn có thể chạy `npx oxlint --type-aware test/hotels.e2e-spec.ts`.