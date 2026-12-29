Mình không chạy được test trong lần này: lệnh `npm ci` cần bạn duyệt, mà repo chưa có `node_modules`. Mình đã viết spec nhưng **chưa chạy lần nào**, nên chưa biết case nào pass hay fail.

**Tests**: `test/hotels.e2e-spec.ts`, 38 case (tính cả các case sinh từ `it.each`), **chưa chạy**.

**Coverage** (mỗi mục dựa trên contract):
- Thứ tự giá tăng dần, cùng giá thì theo mã → "returns all hotels sorted…" và "breaks price ties by id".
- Ví dụ trong contract `city=da nang&maxPrice=1000000` → 2 khách sạn, kiểm tra body HT-002 bằng `toEqual` đầy đủ.
- `city` có dấu, không dấu, khớp một phần, khác hoa thường, bỏ dấu câu (`TP Ho Chi Minh`), không khớp thì `{items: [], total: 0}`, để trống thì không lọc.
- `minPrice`/`maxPrice` tính cả giá đúng bằng mức đó (thử cả mức trên và dưới 1 đồng), bằng 0, `min > max`, để trống thì không lọc.
- `limit`: 1 và 50 hợp lệ, `total` vẫn là tổng số khớp khi bị cắt, để trống thì dùng mặc định.
- `VALIDATION_ERROR` kèm `details` là mảng chuỗi: `limit` 51, 0, -1, 1.5, abc; `minPrice`/`maxPrice` âm, thập phân, chữ.
- `GET /hotels/:id`: đúng dạng contract, giống phần tử trong `items`, `HOTEL_NOT_FOUND` (không có `details`), `NOT_FOUND` khi sai đường dẫn hoặc sai method.

**Contract mismatches**: chưa biết, vì chưa chạy được.

**Not covered**:
- `INTERNAL_ERROR`: không tạo ra được trên stack bình thường.
- `limit` mặc định 20: seed chỉ có 10 khách sạn nên không phân biệt được 20 với không giới hạn. Mình chỉ kiểm tra `items.length <= 20`.
- Chưa chạy `contract-coverage.mjs`.

**Chưa chắc**:
- Một vài case mình suy từ contract chứ chưa thấy API xác nhận: id sai định dạng như `ht-001` hay `abc` có trả `HOTEL_NOT_FOUND` không, và `DELETE /hotels/HT-001` có trả `NOT_FOUND` không. Nếu fail, mình sẽ coi là lệch contract hoặc contract chưa nói rõ, chứ không nới test.
- Skill nói đường dẫn tính từ `backend/`, nhưng repo này không có thư mục đó, nên mình đặt file ở `test/`.

**Cần bạn làm để chạy tiếp**: cho phép mình chạy `npm ci`, rồi `npm run db:start` (cần Docker) và `npx vitest run --config vitest.config.e2e.ts test/hotels.e2e-spec.ts` hai lần. Bạn cũng có thể tự chạy rồi gửi mình kết quả. Mình sẽ phân loại từng lỗi là test sai hay API lệch contract.