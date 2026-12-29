Mình đã viết xong `test/bookings-cancel.e2e-spec.ts` (7 test). Chạy thì 4 test pass và 3 test fail. Cả 3 test fail là do bug trong endpoint, không phải do test sai.

**Bug:** `docs/api-contract.md` quy định hủy lần hai trả `BOOKING_ALREADY_CANCELLED` với mã 409. Nhưng `BookingsService.cancel()` (`src/bookings/bookings.service.ts:92-94`) không bao giờ ném lỗi này. Khi update không khớp dòng nào, nó gọi `findOne(id)`. Hàm đó trả booking đang `CANCELLED` với mã 200. Mã `BOOKING_ALREADY_CANCELLED` chỉ nằm trong decorator Swagger của controller, không có đoạn code nào ném ra nó.

**Kết quả từng test:**
- **Pass:**
  - hủy booking `CONFIRMED` trả 200 và `CANCELLED`, có `cancelledAt`;
  - trạng thái hủy được lưu lại (GET sau đó vẫn thấy `CANCELLED`);
  - id không tồn tại trả 404 `BOOKING_NOT_FOUND`;
  - body trả về của cancel khớp với body của GET.
- **Fail (nhận 200, hợp đồng yêu cầu 409):**
  - hủy lần hai trên booking vừa tạo;
  - hủy `BK-105`, booking đã `CANCELLED` sẵn trong seed;
  - hai lệnh hủy đồng thời (nhận `[200, 200]`, hợp đồng yêu cầu `[200, 409]`).

Mỗi test tự tạo booking mới qua `POST /bookings` với `Idempotency-Key` ngẫu nhiên, nên các test không dùng chung trạng thái. Ngày nhận phòng đặt là 2999 để không bao giờ bị coi là quá khứ. File dùng `createTestApp()` có sẵn, chạy trên Supabase local giống `hotels.e2e-spec.ts`.

Mình chưa sửa service. Test đang khớp với hợp đồng, nên để nó fail cho đến khi bug được sửa. Cách sửa gọn là trong `cancel()`, sau khi `findOne(id)` trả về booking có `status === 'CANCELLED'` thì ném `AppException(409, 'BOOKING_ALREADY_CANCELLED', ...)`. Bạn có muốn mình sửa luôn không?

Chạy lại bằng: `npx vitest run --config ./vitest.config.e2e.ts test/bookings-cancel.e2e-spec.ts`