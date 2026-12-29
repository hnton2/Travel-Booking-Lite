# Prompt log – Hùng

- **Công việc:** API automation và BDD E2E cho TravelMate AI Lite (Tuần 1 và Tuần 2)
- **Công cụ AI:** Claude Code
- **Quy trình:** Prompt → Generate → Review → Execute → Evaluate → Improve
- **Dữ liệu:** chỉ dùng tên và email giả

| Lần | Mục tiêu | Kết quả chạy | Review của Hùng |
|---|---|---|---|
| 1 | Khung API và 2 API checks | 2/2 đạt | ✅ |
| 2 | 8 scenario API, 1 BDD happy path | 10/10 test đạt | ✅ |
| 3 | Sửa điểm yếu, thêm 5 test đặt phòng | 15/15 test đạt | ✅ |
| 4 | Sửa 3 chỗ chưa tốt trong review lần 3 | 17/17 test đạt | ✅ |

> Phần "AI tự review" do AI viết. Phần "Review của Hùng" ở lần 1 và 2 do AI soạn giúp, Hùng đã đọc và đồng ý (29/12/2026). Ở lần 3 và 4, Hùng đọc phần đã làm rồi nhờ AI soạn nhận xét.

---

## Lần 1 (29/12/2026): khung API và 2 API checks

**1. Prompt**
> [bỏ qua nhánh test có sẵn] bây giờ mình làm lại từ đầu , làm đến đâu giải thích chi tiết dễ hiển đến đó cho tôi

**2. Generate: AI tạo ra**
- Khung test Playwright trong thư mục `automation/`
- 2 test: tìm khách sạn với filter hợp lệ, xem chi tiết khách sạn `HT-001`

**3. Review: AI tự review, phát hiện khi làm lần 2**

| Chỗ chưa tốt | Vì sao là vấn đề |
|---|---|
| Test gọi backend đang nối với Supabase chung | 2 test này chỉ đọc nên chưa gây hại. Viết tiếp test đặt phòng thì sẽ tạo booking rác trong dữ liệu chung |
| Test chi tiết khách sạn chỉ so 4 trên 8 trường (`toMatchObject`) | API trả sai địa chỉ, mô tả, điểm hay tiện nghi thì test vẫn xanh |

**4. Execute:** 2/2 đạt. Cố tình sửa sai kết quả mong đợi thì cả 2 đều đỏ.

**5. Evaluate:** đủ yêu cầu "2 API checks", nhưng cách nối database chưa dùng được cho test đặt phòng.

**6. Improve:** sửa cả 2 chỗ ở lần 2.

**Review của Hùng:**
- **Test này kiểm tra điều gì:** Test 1 tìm khách sạn ở Đà Nẵng với giá tối đa 1.000.000 đ, phải ra đúng 2 khách sạn là Han River rồi Sea View. Test 2 xem khách sạn `HT-001`, phải đúng tên Sea View, thành phố Đà Nẵng, giá 950.000 đ.
- **Có khớp `backend/docs/api-contract.md` không:** Có. Contract có đúng ví dụ tìm `da nang` với `maxPrice=1000000` trả về 2 khách sạn, và ghi giá thấp xếp trước.
- **Chỗ sai, thiếu hoặc khó hiểu:** Test 1 chỉ so mã khách sạn, chưa so giá trong danh sách, nên API trả sai giá ở trang tìm kiếm thì test không phát hiện. Test 2 bản đầu chỉ so 4 trường, lần 2 đã sửa.

---

## Lần 2 (29/12/2026): hoàn thành phần code Tuần 1 và Tuần 2

**1. Prompt**
> okey làm hết tuần 1 và Tuần 2 đi sau đó tạo 1 file hướng dẫn giải thích chi tiết từng bước cho tôi

**2. Generate: AI tạo ra**
- 8 scenario API (9 test), có lifecycle: đặt → xem → hủy → kiểm tra trạng thái cuối
- 1 scenario BDD: Search → Details → Booking → Confirmation
- Database riêng cho test (`support/test-db.mjs`)
- File hướng dẫn `docs/HUONG-DAN.md`

**Đã cải thiện so với lần 1**

| Lần 1 | Lần 2 |
|---|---|
| Nối với Supabase chung | Database riêng trên máy, mỗi lần chạy bắt đầu lại từ dữ liệu mẫu |
| So 4 trường của khách sạn | So đủ 8 trường (`toEqual`) |

**3. Review: AI tự review, đối chiếu với API contract**

Các test hiện có khớp contract. Những trường hợp contract có nêu nhưng **chưa có test**:

| Scenario | Còn thiếu |
|---|---|
| Tìm với filter hợp lệ | `minPrice`, `limit`, và giá đúng bằng mức lọc (ví dụ `maxPrice` = 780000 vẫn phải ra Han River) |
| Tìm với filter không hợp lệ | `limit` ngoài khoảng 1–50, giá không phải số nguyên |
| Tạo booking không hợp lệ | Ngày nhận phòng trong quá khứ, tên để trống, khách sạn không tồn tại, thiếu `Idempotency-Key` |
| Chống đặt trùng | Gửi lại cùng `Idempotency-Key` thì không được tạo booking thứ hai |
| Xem và hủy booking | Mã booking không tồn tại |

**4. Execute**

| Kiểm tra | Kết quả |
|---|---|
| Chạy toàn bộ | 10/10 đạt, khoảng 23 giây. Chạy lại trước khi cập nhật log này: vẫn 10/10 |
| Chạy BDD 10 lần liên tiếp | 10/10 đạt |
| Sửa sai kết quả mong đợi của cả 10 test | 10/10 báo đỏ, đúng như phải thế |

Sự cố: test BDD lúc đầu đỏ vì thiếu trình duyệt của Playwright, tải về thì mạng ngắt (`ECONNRESET`). Đã chuyển sang dùng Google Chrome có sẵn (`channel: 'chrome'`).

**5. Evaluate**
- Đạt số lượng của Tuần 2 (4–6 API, 1 BDD).
- Giới hạn: database test chỉ mô phỏng phần Supabase mà backend dùng, nên không bắt được lỗi riêng của Supabase thật.

**6. Improve: prompt đề xuất cho lần sau** (đã dùng ở lần 3)

Prompt lần 2 quá chung, không nói cần kiểm tra trường hợp nào nên AI tự chọn. Prompt cụ thể hơn:

> Đọc `backend/docs/api-contract.md`, mục POST /bookings. Thêm vào `automation/tests/api/bookings.spec.ts` các test: ngày nhận phòng trong quá khứ, tên để trống, khách sạn không tồn tại, thiếu Idempotency-Key, và gửi lại cùng Idempotency-Key không tạo booking thứ hai. Kết quả mong đợi lấy từ contract, không lấy từ code. Không sửa backend. Nếu API khác contract thì giữ nguyên test và báo lại.

**Review của Hùng:**
- **Phạm vi review:** `hotels.spec.ts` (5 test), `bookings.spec.ts` (4 test), `dat-phong.feature` (1 scenario).
- **Có đồng ý với bảng "còn thiếu" không, vì sao:** Đồng ý. Ưu tiên trước hai trường hợp: chống đặt trùng, vì khách bấm hai lần có thể bị đặt hai phòng; và ngày nhận phòng trong quá khứ, vì đây là lỗi nhập dễ gặp.
- **Chỗ AI làm chưa tốt:**
  - Test lifecycle không kiểm tra mã 201 ở bước đặt phòng, chỉ kiểm tra trạng thái `CONFIRMED`. Mã 201 đã có ở test "Tạo booking hợp lệ" nên không nguy hiểm, nhưng thêm vào thì khi lỗi sẽ dễ tìm nguyên nhân hơn.
  - Hai test đặt phòng không hợp lệ chỉ kiểm tra thông báo lỗi, chưa kiểm tra là không có booking nào được tạo.
- **Bài học:** Test đạt hết chưa có nghĩa là test đủ. Cần so với contract để tìm trường hợp còn thiếu, và viết prompt nêu rõ cần kiểm tra trường hợp nào.

---

## Lần 3 (29/12/2026): cải thiện sau review

**1. Prompt:** AI đề xuất ở cuối lần 2, Hùng đồng ý cho chạy, kèm 3 điểm trong phần review.

| | Lần 2 | Lần 3 |
|---|---|---|
| Phạm vi | "làm hết tuần 1 và Tuần 2" | Nêu rõ từng trường hợp cần test |
| Nguồn đúng/sai | Không nói | Lấy từ contract, không lấy từ code |
| Giới hạn | Không nói | Không sửa backend; API khác contract thì giữ test và báo lại |

**2. Generate: AI thay đổi**

| Vấn đề từ review | Đã sửa |
|---|---|
| Test tìm kiếm chỉ so mã khách sạn | So thêm tên và giá |
| Lifecycle không kiểm tra mã 201 | Đã thêm |
| Test đặt sai chưa kiểm tra là không có booking được tạo | Dùng lại đúng `Idempotency-Key` với thông tin đúng: nhận 201 nghĩa là lần sai chưa tạo gì, nhận 422 nghĩa là đã lỡ tạo |
| Thiếu trường hợp | Thêm 5 test: ngày trong quá khứ, tên để trống, khách sạn không tồn tại, thiếu `Idempotency-Key`, chống đặt trùng |

**3. Review: AI tự review.** Còn thiếu so với contract: `minPrice` và `limit`, giá đúng bằng mức lọc, giá không phải số nguyên, dùng lại key với nội dung khác, mã booking không tồn tại.

**4. Execute**

| Kiểm tra | Kết quả |
|---|---|
| Chạy toàn bộ | 15/15 đạt (14 API, 1 BDD) |
| Làm sai 10 test vừa sửa hoặc thêm | 10/10 báo đỏ |
| Giả lập nhập sai mà vẫn tạo booking | 5/5 bị phát hiện, API trả 422 |

**5. Evaluate:** API khớp contract ở mọi trường hợp đã test, chưa tìm thấy lỗi của backend.

**6. Improve:** lần sau bổ sung các trường hợp còn thiếu ở mục 3 và BDD thứ hai (Tuần 3).

**Review của Hùng:**
- **Phạm vi review:** các test sửa hoặc thêm ở lần 3 trong `hotels.spec.ts` và `bookings.spec.ts`.
- **3 điểm ở lần 2 đã sửa chưa:** Đã sửa đủ: so thêm tên và giá, kiểm tra mã 201, kiểm tra lần nhập sai không tạo booking.
- **Có khớp `backend/docs/api-contract.md` không:** Có. Các mã lỗi `INVALID_STAY_DATES`, `VALIDATION_ERROR`, `HOTEL_NOT_FOUND`, `IDEMPOTENCY_KEY_REQUIRED` đều đúng với bảng lỗi trong contract. Contract cũng ghi gửi lại cùng key và cùng nội dung thì không tạo booking trùng.
- **Chỗ AI làm chưa tốt:**
  - Cách kiểm tra "không lỡ tạo booking" dựa vào việc API trả 422 khi dùng lại key với nội dung khác, nhưng chưa có test riêng cho quy tắc 422 này. Đây là trường hợp nên thêm trước.
  - Test chống đặt trùng gửi hai yêu cầu lần lượt, chưa thử gửi cùng lúc như khi khách bấm nút hai lần rất nhanh.
  - Test thiếu `Idempotency-Key` chỉ kiểm tra thông báo lỗi, chưa kiểm tra là không có booking được tạo.
- **Bài học:** Prompt nêu rõ từng trường hợp và nguồn đúng/sai thì kết quả sát yêu cầu hơn. Vẫn phải đọc lại, vì test mới cũng có điểm chưa chặt.

---

## Lần 4 (29/12/2026): sửa 3 chỗ chưa tốt của lần 3

**1. Prompt**
> sửa luôn 3 chỗ chưa tốt đó cho tôi

**2. Generate: AI thay đổi** (chỉ trong `bookings.spec.ts`)

| Chỗ chưa tốt | Đã sửa |
|---|---|
| Chưa có test riêng cho lỗi 422 | Thêm test dùng lại key với ngày trả phòng khác: phải nhận 422 `IDEMPOTENCY_KEY_REUSED`, booking đầu giữ nguyên |
| Chống đặt trùng chỉ thử gửi lần lượt | Thêm test gửi 5 yêu cầu cùng lúc: cả 5 nhận cùng một mã, chỉ có 1 booking |
| Thiếu key chỉ kiểm tra thông báo lỗi | Đếm booking trong database test, phải bằng 0 |

**3. Review: AI tự review.** Việc đếm booking hỏi thẳng database test, nên các test có đếm chỉ chạy được với database test, không chạy được với Supabase của nhóm. Còn thiếu so với contract: `minPrice` và `limit`, giá đúng bằng mức lọc, giá không phải số nguyên, mã booking không tồn tại.

**4. Execute**

| Kiểm tra | Kết quả |
|---|---|
| Chạy toàn bộ | 17/17 đạt (16 API, 1 BDD) |
| Làm sai kết quả mong đợi của test 422 | Báo đỏ |
| Cho tạo thêm một booking trong test thiếu key | Báo đỏ |
| Bỏ ràng buộc chống trùng trong bản sao database test | Test gửi cùng lúc báo đỏ vì ra 5 booking. Test gửi lần lượt vẫn xanh |

**5. Evaluate:** backend khớp contract ở cả 3 trường hợp. Test gửi cùng lúc là cần thiết, vì test gửi lần lượt không phát hiện được lỗi đặt trùng ở dòng cuối bảng trên.

**6. Improve:** lần sau bổ sung các trường hợp còn thiếu ở mục 3 và BDD thứ hai (Tuần 3).

**Review của Hùng:**
- **Phạm vi review:** 2 test mới và 1 test được sửa trong `bookings.spec.ts`.
- **3 chỗ chưa tốt ở lần 3 đã sửa chưa:** Đã sửa đủ, đồng ý với cách làm.
- **Có khớp `backend/docs/api-contract.md` không:** Có. Contract ghi dùng lại key với nội dung khác thì trả 422 `IDEMPOTENCY_KEY_REUSED`, và nhiều request cùng key tới cùng lúc vẫn chỉ tạo một booking.
- **Điểm tốt nhất:** Test gửi 5 yêu cầu cùng lúc. Khi bỏ ràng buộc chống trùng, test này phát hiện ra 5 booking, còn test gửi lần lượt vẫn xanh.
- **Chỗ còn hạn chế:**
  - Test có đếm booking phụ thuộc vào database test, nên không chạy được với Supabase của nhóm.
  - Contract ghi nếu booking đã hủy thì gửi lại cùng key sẽ nhận về trạng thái `CANCELLED`. Trường hợp này chưa có test.
- **Bài học:** Test xanh chưa chắc đã bắt được lỗi. Cần cố tình tạo lỗi để xem test có báo đỏ không.

---

## Mẫu cho lần sau (copy đoạn này)

```
## Lần N (ngày): mục tiêu

**1. Prompt:** câu đã hỏi AI, chép nguyên văn
**2. Generate:** AI tạo ra gì
**3. Review:** tôi đọc lại và thấy gì
**4. Execute:** chạy ra sao, mấy test đạt
**5. Evaluate:** đủ yêu cầu chưa, còn thiếu gì
**6. Improve:** sửa prompt hoặc code thế nào
```
