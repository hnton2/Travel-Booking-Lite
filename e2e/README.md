# TravelMate E2E

Test BDD qua trình duyệt và API automation cho cả hệ thống: web → API → database.

## Chạy

Không cần Docker hay file `.env`. Cần đã `npm install` trong `backend` và `frontend`.

```bash
npm install
npx playwright install chromium
npm run verify          # build hai app, kiểm tra type, chạy toàn bộ test
```

| Lệnh | Việc |
| --- | --- |
| `npm run build:apps` | Build backend và frontend. Chạy lại sau khi sửa code app: test chạy trên bản build |
| `npm test` | Toàn bộ test |
| `npm run test:api` | Chỉ API, không mở trình duyệt hay web |
| `npm run test:bdd` | Chỉ BDD |
| `npm run test:smoke` | Các test gắn `@smoke` |
| `npm run test:mutation` | Phá từng luật nghiệp vụ trên bản copy của API và web, xem test có đỏ không. Chạy riêng: `test:mutation:api`, `test:mutation:web` |
| `npm run gate` | Cổng chất lượng trước khi commit: quy tắc, type, build, toàn bộ test kèm coverage contract, unit test, chạy lặp test mới, mutation. Thêm `-- --quick` khi đang làm dở |
| `npm run check:rules` / `npm run check:commit` | Chỉ kiểm tra quy tắc viết test / tên nhánh và commit message |
| `npm run test:ui` / `npm run report` | Playwright UI / báo cáo HTML kèm trace |

## Chia tầng

| Tầng | Ở đâu | Trả lời câu hỏi |
| --- | --- | --- |
| Unit | `backend/src/**/*.spec.ts`, `frontend/src/**/*.test.ts*` | Từng hàm, từng component có đúng không |
| Tích hợp backend | `backend/test/` | Module Nest, SQL và MCP server có đúng không |
| **API automation** | `tests/api/` | API đã build có giữ đúng luật nghiệp vụ và contract không |
| **BDD E2E** | `tests/bdd/` | Khách có làm được việc của mình không |
| Eval AI | `backend/triage/` | Model phân loại đúng bao nhiêu phần trăm |

- Ca biên và tổ hợp đặt ở API vì nhanh. BDD chỉ giữ hành trình của khách và những gì chỉ thấy trên UI.
- Eval tách riêng vì output của model không cố định: nó chấm theo ngưỡng, còn các tầng trên phải đúng 100%.

## Vì sao hợp với cách làm AI viết code

| Rủi ro khi AI viết cả code lẫn test | Cách chặn |
| --- | --- |
| Hiểu sai yêu cầu | Feature là bản đặc tả người đọc và duyệt được, mỗi kịch bản có mã như `@BOOK-05` |
| Test xanh nhưng không kiểm tra gì | `test:mutation` |
| Đổi API mà quên frontend | Mọi phản hồi được so với OpenAPI; `schema.d.ts` của frontend phải khớp contract |
| Sửa test cho xanh | Quy tắc trong [AGENTS.md](AGENTS.md), người review diff của `.feature` |
| Agent ghi nhầm vào database chung | Suite tự dựng server riêng ở cổng 4300–4303 và từ chối database không phải local |

## Quy trình với Claude Code

Gõ `/test-feature <yêu cầu>` ở thư mục gốc repo. Người chỉ cần duyệt plan và quyết định khi có lỗi app.

| Bước | Ai làm | Bằng chứng để qua bước |
| --- | --- | --- |
| 1. Plan | agent `test-planner` (chỉ đọc) | **Người duyệt** plan và kịch bản |
| 2. Viết test | agent `test-implementer` | `gate -- --quick` đạt |
| 3. Review | agent `test-reviewer` (chỉ đọc, độc lập) | `APPROVE`, tối đa 2 vòng |
| 4. Chạy và regression | skill `/test-regression` | `npm run gate` đạt, ghi vào `.gate/result.json` |
| 5. Tài liệu, commit, báo cáo | skill `/test-ship` | `check:commit` đạt, báo cáo theo mẫu |

Hook trong `.claude/settings.json` chặn Claude commit lên `main`, hoặc commit code test chưa qua `gate`. Hook chỉ áp dụng cho Claude Code, không chặn commit từ terminal của bạn.

Coverage ở đây nghĩa là: mỗi mã trả về và mã lỗi trong OpenAPI có test API, mỗi kịch bản BDD có một mutant chứng minh nó đỏ được. Đây không phải phần trăm dòng code.

## Môi trường test

```
trình duyệt → web :4300 → fault proxy :4302 → API :4301 → database :4303
```

- **Database** ([stack/database.mjs](stack/database.mjs)): Postgres thật chạy trong Node (PGlite), nạp đúng migration và seed của repo, giả lập phần PostgREST mà backend dùng. Dữ liệu nằm trong RAM nên lần chạy nào cũng bắt đầu từ seed. Gặp phần chưa hỗ trợ thì nó báo 501. Nó vẫn có thể khác Supabase ở ca hiếm, nên trước khi kết luận một lỗi liên quan database thì chạy lại với `E2E_DB=supabase`.
- **Fault proxy** ([stack/fault-proxy.mjs](stack/fault-proxy.mjs)): trình duyệt không gọi API trực tiếp nên `page.route()` không giả lập được sự cố. Proxy chặn yêu cầu hoặc làm mất phản hồi, nhờ đó kiểm tra được việc khách bấm lại mà không đặt trùng.

Dùng Supabase local (cần Docker, đã `npm run db:start` và có `backend/.env`): đặt biến `E2E_DB=supabase` rồi chạy như trên. Dữ liệu test nằm lại trong database đó; dọn bằng `npm run db:reset`.

## Lỗi đã biết

[tests/api/known-bugs.spec.ts](tests/api/known-bugs.spec.ts) ghi hành vi đúng và đánh dấu `test.fail()`. Khi lỗi được sửa, suite sẽ đỏ ở đó để nhắc gỡ dấu.
