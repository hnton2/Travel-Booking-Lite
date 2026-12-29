Mình đã viết test cho cả hai endpoint, và **API chạy đúng contract ở mọi case đã test**.

**Tests**: `test/hotels.e2e-spec.ts`, 34 case, chạy 2 lần trên Supabase local, cả hai lần đều pass. Mình chỉ thêm file này, không sửa `src/`.

**Coverage** (mục contract → tên test):

| Mục trong contract | Test |
| --- | --- |
| Giá thấp xếp trước, không tham số thì không lọc | `returns every hotel, cheapest first…` |
| Body đầy đủ (ví dụ `da nang` + `maxPrice=1000000`) | `returns the full response shape…` |
| `city` có dấu, không dấu, khớp một phần | `matches city "%s"…` |
| `minPrice`, `maxPrice` tính cả giá ở biên | `treats price bounds as inclusive` |
| Giá từ 0 | `accepts 0 as minPrice`, `accepts 0 as maxPrice` |
| `total` tính sau khi lọc, trước khi cắt theo `limit` | `cuts items at limit=1…`, `counts total after filtering…` |
| `limit` từ 1 đến 50 | các test `limit=1`, `limit=50`; `limit=0` và `51` nằm trong nhóm `VALIDATION_ERROR` |
| Tham số để trống | `does not filter on an empty %s` |
| Không khớp gì thì 200 và danh sách rỗng | `answers 200 with an empty list…` |
| `VALIDATION_ERROR` kèm `details` | `answers VALIDATION_ERROR with details for ?%s` |
| `GET /hotels/{id}` trả đủ field | `returns the hotel with every field` |
| `HOTEL_NOT_FOUND` | `answers HOTEL_NOT_FOUND for unknown id %s` |

**Contract mismatches**: không có.

**Một chỗ mình tự diễn giải:** case `?unknown=1` mong đợi `VALIDATION_ERROR`. Contract ghi "có field lạ" nhưng không nói rõ có áp dụng cho query parameter không. API hiện trả lỗi; nếu nhóm muốn giữ hành vi này thì nên ghi rõ trong contract.

**Chưa test được:**
- **Cùng giá thì xếp theo mã:** seed không có hai khách sạn nào cùng giá.
- **`limit` mặc định là 20:** seed chỉ có 10 khách sạn, nên chưa phân biệt được mặc định 20 với số khác từ 10 trở lên.
- **`rating` là `null`, `description` rỗng:** seed không có dữ liệu như vậy.

Muốn test ba mục này thì cần thêm dữ liệu vào seed hoặc cho test tự tạo khách sạn. Mình chưa làm vì dữ liệu khách sạn đang dùng chung và được coi là chỉ đọc trong test.