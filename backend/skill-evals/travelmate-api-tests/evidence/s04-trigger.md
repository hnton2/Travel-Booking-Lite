# S04: câu hỏi đã thử và skill có kích hoạt không

Skill `travelmate-api-tests` v0.1.0, model `claude-sonnet-5-5`, 2026-12-27, mỗi câu chạy 3 lần. Precision 1.0, recall 1.0. Mô tả đang dùng nằm ở frontmatter của [SKILL.md](../../../.claude/skills/travelmate-api-tests/SKILL.md); số liệu gốc ở [trigger-results-iteration-1.json](../trigger-results-iteration-1.json).

## Nên kích hoạt

| Câu hỏi                                                                                                                       | Kích hoạt | Skill khác được gọi |
| ----------------------------------------------------------------------------------------------------------------------------- | --------- | ------------------- |
| viết e2e test cho endpoint hủy booking giúp mình, nhớ có case hủy 2 lần                                                       | 3/3       | —                   |
| Mình vừa chỉnh GET /hotels/:id trả HOTEL_NOT_FOUND khi sai mã, thêm test e2e cho nó đi                                        | 3/3       | —                   |
| check xem API booking hiện tại còn khớp với docs/api-contract.md không, viết test để chứng minh                               | 3/3       | —                   |
| file test/hotels.e2e-spec.ts còn thiếu case limit=50 và minPrice bằng đúng giá, bổ sung giúp                                  | 3/3       | —                   |
| can you add e2e coverage for the Idempotency-Key rules on POST /bookings? reusing a key with a different body should be a 422 | 3/3       | —                   |
| test e2e cho api tìm khách sạn theo thành phố gõ không dấu, kiểu 'da nang' với 'ha noi'                                       | 3/3       | —                   |
| sau khi refactor BookingsService.cancel mình sợ hỏng hành vi trả 409, viết test e2e để giữ nó lại                             | 3/3       | —                   |
| viet test cho POST /api/bookings: thieu header idempotency, ngay checkin trong qua khu, email sai dinh dang                   | 3/3       | —                   |
| Write contract tests for the TravelMate hotels and bookings endpoints and run them locally                                    | 3/3       | —                   |
| e2e test cho GET /bookings/{id}: mã không tồn tại thì 404 BOOKING_NOT_FOUND, còn mã đúng thì trả đúng shape booking           | 3/3       | —                   |
| mentor muốn bằng chứng API chạy đúng contract, viết bộ test e2e cho cả 5 endpoint rồi chạy thử                                | 3/3       | —                   |
| test/bookings.e2e-spec.ts đang fail ở case retry đồng thời cùng Idempotency-Key, xem sửa test giúp mình                       | 3/3       | —                   |

## Không nên kích hoạt

| Câu hỏi                                                                                                            | Kích hoạt | Skill khác được gọi |
| ------------------------------------------------------------------------------------------------------------------ | --------- | ------------------- |
| viết unit test cho hàm trong src/hotels/normalize-search.ts, mock hết không cần database                           | 0/3       | —                   |
| chạy npm run triage -- eval với model sonnet rồi tóm tắt báo cáo giúp mình                                         | 0/3       | —                   |
| thêm test cho MCP server: tool get_booking phải trả lỗi rõ ràng khi booking không tồn tại                          | 0/3       | —                   |
| cập nhật docs/api-contract.md: thêm mục GET /health trả về { status: 'ok' }                                        | 0/3       | —                   |
| trong NestJS 12 dùng overrideProvider để mock một provider trong Test.createTestingModule thế nào? giải thích ngắn | 0/3       | nestjs-testing      |
| thêm endpoint GET /bookings?guestEmail= để lấy danh sách booking của một khách                                     | 0/3       | nestjs-feature      |
| deploy bản mới lên Cloudflare rồi curl thử /api/hotels?city=da nang xem có chạy không                              | 0/3       | —                   |
| giải thích giúp mình Idempotency-Key trong POST /bookings hoạt động thế nào, nhất là khi 2 request tới cùng lúc    | 0/3       | —                   |
| viết test Playwright cho trang đặt phòng bên frontend Next.js                                                      | 0/3       | —                   |
| ValidationPipe đang trả message tiếng Anh cho lỗi VALIDATION_ERROR, đổi sang tiếng Việt giúp                       | 0/3       | nestjs-feature      |
| load test API /hotels bằng k6 xem chịu được bao nhiêu request mỗi giây                                             | 0/3       | —                   |
| npm run db:start báo lỗi docker không kết nối được, sửa giúp mình                                                  | 0/3       | —                   |
