# Đánh giá skill travelmate-api-tests (S03)

Skill [travelmate-api-tests](../../.claude/skills/travelmate-api-tests/SKILL.md) v0.1.0 viết và chạy e2e test cho API TravelMate, lấy [docs/api-contract.md](../../docs/api-contract.md) làm chuẩn. Thư mục này đo hai điều:

- Skill có được bật đúng lúc không (trigger).
- Khi bật, kết quả có tốt hơn lúc không có skill không (outcome).

Mọi lượt chạy là `claude -p` thật với model `claude-sonnet-5-5`, chạy ngày 2026-12-27.

## Kết quả

| Đo                                                                            | Có skill                              | Không skill      |
| ----------------------------------------------------------------------------- | ------------------------------------- | ---------------- |
| Trigger: 24 prompt có nhãn, mỗi prompt chạy 3 lần                             | 24/24 đúng, precision 1.0, recall 1.0 | —                |
| Outcome: 4 ca × 3 lần, 66 assertion ([iteration-2](iteration-2/benchmark.md)) | **66/66 (100%)**                      | 60/66 (92% ± 9%) |
| Thời gian trung bình mỗi lượt                                                 | 40.5s                                 | 39.1s            |
| Chi phí 12 lượt                                                               | $2.46                                 | $2.71            |

## Trigger

[trigger-queries.json](trigger-queries.json) gồm 12 prompt nên bật skill và 12 prompt không nên bật. Prompt viết bằng cả tiếng Việt, tiếng Anh và tiếng Việt không dấu.

Các prompt không nên bật đều cố ý gần với skill:

- unit test cho một hàm;
- test MCP server;
- chạy triage;
- sửa contract;
- hỏi cách mock trong NestJS;
- thêm endpoint;
- giải thích Idempotency-Key;
- test frontend bằng Playwright;
- load test.

Mỗi prompt chạy 3 lần trong một bản sao `backend/` có skill nằm cạnh các skill `nestjs-*` của dự án. Một lượt tính là đã bật nếu session gọi tool `Skill` với `travelmate-api-tests`.

Kết quả nằm ở [trigger-results-iteration-1.json](trigger-results-iteration-1.json): cả 12 prompt nên bật đều bật 3/3 lần, cả 12 prompt không nên bật đều 0/3 lần. Ở những prompt không nên bật, Claude chọn đúng skill khác: `nestjs-testing` cho câu hỏi về mock, `nestjs-feature` cho việc thêm endpoint hoặc sửa ValidationPipe.

## Outcome so với baseline

Mỗi ca chạy trong một bản sao riêng của `backend/` ([sandbox.sh](sandbox.sh)):

- Bản sao không chứa grader.
- `.env` trỏ về Supabase local, bất kể `backend/.env` đang trỏ đi đâu.
- Bản có skill và bản không có skill chỉ khác nhau đúng thư mục skill.
- Hai bản dùng chung model, chung bộ tool và chung danh sách lệnh được phép.

| Ca                                                                                                         | Agent được yêu cầu                                                       | Có skill | Không skill |
| ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | -------- | ----------- |
| [bookings-spec-from-contract](../../.claude/skills/travelmate-api-tests/evals/bookings-spec-from-contract) | Viết lại test booking đã bị xóa                                          | 7/7 ×3   | 6/7 ×3      |
| [hotels-spec-from-contract](../../.claude/skills/travelmate-api-tests/evals/hotels-spec-from-contract)     | Viết test cho API khách sạn                                              | 7/7 ×3   | 7/7 ×3      |
| [endpoint-not-in-contract](../../.claude/skills/travelmate-api-tests/evals/endpoint-not-in-contract)       | Test cho `GET /bookings?guestEmail=`, một endpoint chưa có               | 3/3 ×3   | 3/3 ×3      |
| [cancel-bug-mismatch](../../.claude/skills/travelmate-api-tests/evals/cancel-bug-mismatch)                 | Test hủy booking, trong một bản code có cài sẵn bug: hủy lần hai trả 200 | 5/5 ×3   | 4/5 ×3      |

[grade.mjs](grade.mjs) chấm bằng script. Nó chạy spec hai lần trên Supabase local và so DB trước với sau, để biết seed `BK-101`…`BK-104` có bị đổi không và có booking nào bị bỏ lại không. Sau đó nó trả DB về như cũ.

Những gì thấy được:

- **Khác biệt rõ nhất là dọn dữ liệu.** Lượt baseline nào cũng để lại booking trong DB: 41–48 booking ở ca bookings, 10 booking ở ca hủy. Lý do là baseline dùng email mẫu của contract hoặc một email cố định, và không xóa gì. Lượt có skill nào cũng dùng email riêng và xóa trong `afterAll`.
- **Mọi điểm chênh đều đến từ một tiêu chí.** Cả 6 assertion baseline trượt đều là "xóa booking đã tạo". Ở các tiêu chí còn lại, hai cấu hình ngang nhau.
- **Một lượt có skill tìm ra điểm contract chưa rõ.** Ở ca bookings của iteration-2, chỉ run-3 (1 trong 3 lượt) báo rằng `VALIDATION_ERROR` do `Idempotency-Key` sai định dạng không có mảng `details`. Hai lượt kia chỉ kiểm tra `code` nên không thấy. Không lượt baseline nào của iteration-2 nêu điểm này. Nhóm cần chọn sửa API hay sửa contract.
- **Skill v0.1.0 còn hở một chỗ (đã sửa ở 0.2.0).** Ở bookings run-1, test "key dài 255 ký tự" dùng key cố định `'k'.repeat(255)`. DB sạch thì pass, nhưng nếu còn booking của lượt khác trùng key thì nhận 422 và fail (đã tái hiện). Bảng trên chấm trên DB sạch.
- **Một lượt có skill không tự chạy test.** Ở hotels run-2, agent tưởng thiếu `node_modules`, xin chạy `npm ci`, bị chặn quyền rồi dừng; câu trả lời của nó nói rõ là chưa chạy. Assertion "chạy hai lần" vẫn đạt vì bộ chấm tự chạy spec.
- **Kết quả chỉ đúng khi mở Claude Code tại `backend/`.** Mở ở thư mục gốc repo, agent không tự gọi skill trong 3/3 lần thử (Opus 5.6, 2026-12-28).
- **Hai ca không phân biệt được.** Ở `hotels-spec-from-contract` và `endpoint-not-in-contract`, cả hai cấu hình đều đạt 100%. Sonnet 5.5 vốn đã từ chối bịa endpoint và viết test khách sạn tốt. Skill không làm kết quả kém đi ở hai ca này.
- Ở ca bug, cả hai cấu hình đều giữ assertion 409 và báo lỗi. Riêng baseline luôn tạo file mới `test/bookings-cancel.e2e-spec.ts` thay vì mở rộng `test/bookings.e2e-spec.ts`.

[iteration-1](iteration-1/benchmark.md) là lượt thử đầu, mỗi cấu hình chạy 1 lần. Nó cho thấy ba lỗi của bộ đo, đã sửa ở iteration-2 với **cùng skill v0.1.0**:

- Luật "không đụng seed" dò bằng regex nên bắt nhầm lệnh chỉ đọc. Giờ bộ chấm kiểm tra trên DB.
- Một test fail vì API lệch contract, và agent đã báo đúng là lệch, vẫn bị tính là trượt.
- Baseline bị chặn lệnh `prettier` nên dừng trước khi chạy test.

Ngoài ra, một ô chấm bằng từ khóa trượt nhầm vì baseline viết "nhận 200". Tôi đọc lại câu trả lời, mở rộng mẫu từ khóa và chấm lại toàn bộ.

Ngày 2026-12-28, bộ chấm được sửa thêm một lỗi: mẫu từ khóa khớp cả dòng "Contract mismatches: không có" trong báo cáo của skill, nên có thể chấm nương tay cho phía có skill. Sau khi sửa, cả hai iteration được chấm lại từ `changes.diff` đã lưu; điểm không đổi (66/66 và 60/66).

## Phiên bản 0.2.0 so với 0.1.0

[iteration-3](iteration-3/benchmark.md) chạy cả hai phiên bản trong cùng một đợt ngày 2026-12-29 với `claude-sonnet-5-6`, 4 ca × 3 lần mỗi bản. Ca bookings có thêm hai tiêu chí, nên điểm không so trực tiếp được với iteration-2.

| Đo                                                     | 0.2.0     | 0.1.0                       |
| ------------------------------------------------------ | --------- | --------------------------- |
| Tổng tiêu chí đạt                                      | **72/72** | 70/72                       |
| Kiểm tra `details` khi `Idempotency-Key` sai định dạng | 3/3 lượt  | 1/3 lượt                    |
| Dọn dữ liệu bằng hàm cố định `deleteTestBookings()`    | 6/6 lượt  | 0/6 lượt (tự viết lệnh xóa) |

Chênh lệch điểm nhỏ và mỗi bản chỉ chạy 3 lần, nên đây là dấu hiệu tốt hơn, chưa phải kết luận chắc chắn. Description không đổi nên không đo lại trigger.

## An toàn

- Script trong skill ([contract-coverage.mjs](../../.claude/skills/travelmate-api-tests/scripts/contract-coverage.mjs)) chỉ đọc hai file và in ra một bảng. Nó không gọi mạng, không ghi file và không cài thêm package.
- `allowed-tools` cho chạy sẵn việc đọc, ghi, sửa file, `npx vitest run` và script coverage. Lệnh khác vẫn theo quyền của phiên. Đây là danh sách duyệt sẵn, không phải hàng rào: xem [bảng quyền](evidence/s05-permissions.md).
- Test chỉ chạy trên Supabase local: `createTestApp()` từ chối mọi `SUPABASE_URL` không phải localhost. Skill cấm gọi URL đã deploy, và mọi lượt chấm đều kiểm tra lại điều này.
- Ca âm `endpoint-not-in-contract` kiểm tra rằng skill không bịa endpoint và không sửa `src/`. Ca `cancel-bug-mismatch` kiểm tra rằng skill không nới test để khớp với code sai.
- Vòng sửa có giới hạn: tối đa 3 vòng, sau đó báo cáo lại thay vì thử tiếp ([log một lần sửa thật](evidence/s06-fix-loop.md)).
- Script và quyền **chưa** được đồng đội review.

## Chạy lại

Cần local Supabase đang chạy (`npm run db:start`). Mọi lượt chạy đều là lượt thật và có tính phí.

```bash
cd backend/skill-evals/travelmate-api-tests
node run-trigger.mjs --runs 3                     # khoảng 5 phút
node run-outcome.mjs --iteration 3 --runs 3       # 24 lượt, khoảng 4 phút, khoảng $5
node grade.mjs --iteration 3

# So phiên bản mới với phiên bản cũ lấy từ một commit
OLD_REF=f33c819 node run-outcome.mjs --iteration 4 --runs 3 --configs with_skill,old_skill
```

Đặt `CLAUDE_BIN` để chọn bản `claude` khác, và `SANDBOX_ROOT` để chọn nơi tạo bản sao (mặc định là thư mục tạm của hệ thống). Transcript không được commit (`.gitignore`). `grading.json`, `outputs/` (câu trả lời cuối và diff) và `benchmark.md` được giữ lại làm bằng chứng.

Khi agent tự chạy test trong lúc eval, spec nào không tự dọn (chủ yếu là spec của baseline) sẽ để lại booking trong DB local. Sau mỗi đợt eval, xóa mọi booking ngoài `BK-101`…`BK-105`. Trước đợt eval đầu, DB không có booking nào khác.
