Mình đã viết `test/hotels.e2e-spec.ts` cho `GET /hotels` và `GET /hotels/:id`. API đúng contract ở mọi case đã test, trừ một chỗ lệch về giá trần.

```
- [x] 1. Read the contract for each endpoint asked about
- [x] 2. List the cases
- [x] 3. Write or extend the spec
- [x] 4. Run it twice (at most 3 fix rounds)
- [x] 5. Check coverage
- [x] 6. Report
```

**Tests**: `test/hotels.e2e-spec.ts`, 30 case, chạy hai lần trên Supabase local, cả hai lần **29 pass, 1 fail**.

**Coverage**
- Dạng response của danh sách → `returns the full shape for the contract example (city + maxPrice)`
- Giá thấp xếp trước → `returns every hotel, cheapest first, without filters`
- `city` có dấu, không dấu, khớp một phần → `matches city "%s" …`, `matches a city whose name has punctuation …`
- `minPrice`, `maxPrice` tính cả biên và nhận 0 → `includes a price equal to …`, `combines minPrice and maxPrice …`, `accepts 0 as a price bound`
- `limit` và `total` → `cuts items to limit=1 …`, `accepts limit=50`; 0 và 51 nằm trong nhóm `VALIDATION_ERROR`
- Tham số để trống thì không lọc → `treats an empty %s as no filter`
- Không khớp gì → `returns 200 with an empty list when nothing matches`
- `VALIDATION_ERROR` (sai kiểu, ngoài khoảng, field lạ) → `answers VALIDATION_ERROR for ?%s`
- `GET /hotels/:id` → `returns the full hotel …`, `answers HOTEL_NOT_FOUND for an unknown id`

**Contract mismatches**
- Contract chỉ ghi giá "số nguyên VND, từ 0", nhưng `?maxPrice=2000000000` trả **400** thay vì 200. Nguyên nhân là `@Max(1_000_000_000)` ở `src/hotels/dto/search-hotels.query.ts`, áp cho cả `minPrice` và `maxPrice`.

Nhóm cần chọn một trong hai:
- **Giữ giới hạn:** ghi "0–1.000.000.000" vào contract (cả file trong repo và Claude Doc), rồi đổi test để mong `VALIDATION_ERROR`. Mình nghiêng về cách này vì trần 1 tỷ một đêm là hợp lý.
- **Bỏ giới hạn:** sửa code theo contract.

Mình không sửa `src/` hay contract, nên test này sẽ fail cho tới khi nhóm chốt.

**Not covered**
- **Cùng giá thì xếp theo mã:** seed không có hai khách sạn trùng giá, và mình không thêm dữ liệu vào bảng dùng chung.
- **`limit` mặc định 20 và việc cắt ở 50:** seed chỉ có 10 khách sạn.
- **`rating: null` và `description` rỗng:** seed không có dòng nào như vậy.
- **`INTERNAL_ERROR`:** không tạo được khi stack đang chạy bình thường.
- **Bản đã deploy:** test chỉ chạy trên local.