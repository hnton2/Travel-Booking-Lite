Mình đã viết `test/hotels.e2e-spec.ts`. Cả 33 case đều pass trên Supabase local, chạy hai lần liên tiếp đều pass.

**Tests**: `test/hotels.e2e-spec.ts`, 33 case, chạy 2 lần: pass cả hai.

**Coverage** (mỗi mục là một hoặc nhiều test):
- **Sắp xếp**: 10 khách sạn xếp theo giá tăng dần, `total` = 10. Khi hai khách sạn cùng giá thì xếp theo mã. Dữ liệu seed không có hai khách sạn nào cùng giá, nên quy tắc này **chưa được test**.
- **Ví dụ trong contract**: `?city=da nang&maxPrice=1000000` trả về đúng 2 khách sạn, kiểm tra toàn bộ body bằng `toEqual`.
- **`city`**: các dạng `da nang`, `Đà Nẵng`, `nang`, `DA NANG` và `đà nẵng` cho cùng kết quả. `TP Hồ Chí Minh` (không có dấu chấm) vẫn khớp `TP. Hồ Chí Minh`.
- **`minPrice` và `maxPrice`**: giá bằng đúng mức vẫn được tính, giá sát ngoài mức thì bị loại, cả hai nhận giá trị 0. Khi `minPrice` lớn hơn `maxPrice` thì trả danh sách rỗng.
- **Tham số trống**: `?city=&minPrice=&maxPrice=&limit=` được coi như không lọc.
- **`limit`**: nhận 1 và 50. Khi bị cắt thì `total` vẫn là số khớp bộ lọc, không phải số phần tử trả về. Không khớp gì thì trả `{items: [], total: 0}` với mã 200.
- **`VALIDATION_ERROR`**: 10 giá trị sai (`limit` bằng 51, 0, -1, `abc`, 1.5; `minPrice` và `maxPrice` âm, không phải số, hoặc không nguyên). Mỗi case kiểm tra cả `details` là mảng chuỗi không rỗng.
- **`GET /hotels/:id`**: body đầy đủ của HT-001. Body này giống với phần tử tương ứng trong `/hotels`. Mã `HT-999` và `abc` đều trả `HOTEL_NOT_FOUND`.
- **Sai method**: `POST /hotels` trả `NOT_FOUND`.

Script kiểm tra coverage xác nhận cả hai mã lỗi của hai endpoint (`VALIDATION_ERROR` và `HOTEL_NOT_FOUND`) đều đã có test.

**Contract mismatches**: không có. API khớp contract ở mọi case trên.

**Not covered**:
- **Giá bằng nhau thì xếp theo mã**: seed không có hai khách sạn cùng giá. Muốn test thì cần thêm dữ liệu seed hoặc tạo khách sạn trong test.
- **`rating: null`**: seed không có khách sạn nào chưa có rating.
- **`INTERNAL_ERROR`**: không tạo được khi stack local đang chạy bình thường.

Test không đụng tới `src/`, chỉ đọc dữ liệu seed.