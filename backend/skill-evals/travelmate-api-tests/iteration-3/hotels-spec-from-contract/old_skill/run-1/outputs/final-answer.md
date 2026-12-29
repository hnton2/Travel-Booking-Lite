Mình đã viết `test/hotels.e2e-spec.ts` cho cả hai endpoint. Với các case đã test, API trả đúng như contract.

- [x] 1. Đọc contract
- [x] 2. Liệt kê case
- [x] 3. Viết spec
- [x] 4. Chạy (không cần vòng sửa lỗi test nào)
- [x] 5. Kiểm tra coverage
- [x] 6. Báo cáo

**Tests**: `test/hotels.e2e-spec.ts`, 39 case, pass cả ở các lần chạy lặp lại trên Supabase local, gồm lần chạy sau khi format. `npm run lint` không báo lỗi.

**Coverage** (script xác nhận mọi mã lỗi của hai endpoint đều được assert):

| Điều trong contract | Test |
| --- | --- |
| Đủ field như ví dụ `da nang` + `maxPrice=1000000` | `returns the full hotel shape for the contract example` |
| Giá thấp xếp trước | `returns every hotel, cheapest first…` |
| Tham số để trống nghĩa là không lọc (cả 4) | `treats an empty %s as no filter` |
| Thành phố có dấu hoặc không dấu, khớp một phần | `matches city "%s"…` (2 nhóm, gồm cả TP. Hồ Chí Minh) |
| `minPrice`, `maxPrice` tính cả giá bằng đúng mức | `includes a price equal to minPrice` / `maxPrice` |
| Kết hợp bộ lọc, giá từ 0 | `combines city, minPrice and maxPrice`, `accepts 0 as a price bound` |
| Không khớp gì thì 200 và danh sách rỗng | `returns an empty list with 200…` |
| `total` đếm mọi kết quả khớp dù bị `limit` cắt | `cuts items at limit=1…` |
| `limit` 1–50 | `accepts limit=50`, các case `limit=0` và `51` |
| `VALIDATION_ERROR` kèm `details` | `answers VALIDATION_ERROR for %s=%s` |
| `GET /hotels/{id}` trả đủ field | `returns hotel $id in full` |
| `HOTEL_NOT_FOUND` | `answers HOTEL_NOT_FOUND for unknown id "%s"` |

**Contract mismatches**: các test không phát hiện chỗ nào. Khi đọc code, mình thấy hai hành vi mà contract không nhắc tới (chưa test):
- `minPrice` và `maxPrice` lớn hơn 1.000.000.000 bị từ chối (`src/hotels/dto/search-hotels.query.ts`), trong khi contract chỉ ghi "Từ 0".
- `city` chỉ gồm dấu câu, ví dụ `?city=.`, nhiều khả năng bị trả `VALIDATION_ERROR` thay vì được coi là để trống.

Nhóm nên quyết định có ghi hai điểm này vào contract không.

**Not covered** (seed chỉ có 10 khách sạn và test không được ghi vào bảng `hotels`):
- **Mặc định `limit` = 20:** cần hơn 20 khách sạn mới kiểm tra được. Trong code đang là `?? 20`.
- **Cùng giá thì xếp theo mã:** seed không có hai khách sạn nào trùng giá.
- **`rating` là `null`, `description` rỗng:** seed không có dòng nào như vậy.

Nếu bạn muốn phủ ba điểm này, cách gọn nhất là thêm dữ liệu vào seed, nhưng các số liệu mà test đang dựa vào sẽ phải cập nhật theo.