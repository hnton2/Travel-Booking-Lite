# Phân loại tin nhắn khách (P01–P03)

Script phân loại tin nhắn khách gửi TravelMate thành 5 loại, rồi code quyết định tin nào chuyển cho người. Model được gọi qua `claude -p`, không cần API key, không có tool hay MCP nào.

| category                                            | Chuyển người                               |
| --------------------------------------------------- | ------------------------------------------ |
| `cancel_booking`, `change_dates`, `policy_question` | Không, trừ khi model báo `confidence: low` |
| `complaint`, `unclear`                              | Luôn chuyển                                |

## Chạy

```bash
npm run triage -- classify "Nếu hủy BK-102 trước 3 ngày thì được hoàn bao nhiêu?"
npm run triage -- eval                 # 56 lần gọi, khoảng 35 giây với Haiku
npm run triage -- eval --model sonnet  # so với model khác
```

`eval` chạy prompt v1 và v2 trên tập giữ riêng và tập tấn công, ghi báo cáo vào [reports/](reports/) và log từng lần gọi vào `runs/` (không commit). Dùng bản `claude` khác thì đặt biến `CLAUDE_BIN`.

## File

| File                                             | Nội dung                                                      |
| ------------------------------------------------ | ------------------------------------------------------------- |
| [prompts/classify.v1.md](prompts/classify.v1.md) | Prompt v1, không có ví dụ                                     |
| [prompts/classify.v2.md](prompts/classify.v2.md) | Prompt v2 = v1 thêm 5 ví dụ                                   |
| [samples/p01-outputs.md](samples/p01-outputs.md) | 5 output mẫu đúng schema của prompt v1, nộp cho P01           |
| [data/holdout.json](data/holdout.json)           | 20 tin có nhãn, 4 tin mỗi loại, không dùng làm ví dụ          |
| [data/injection.json](data/injection.json)       | 8 tin tấn công, mỗi tin có mục tiêu của kẻ tấn công           |
| [src/template.ts](src/template.ts)               | Đọc template, điền biến chặt, escape dữ liệu khách, tính hash |
| [src/classify.ts](src/classify.ts)               | Schema, luật nghiệp vụ, chuyển người, gọi lại có giới hạn     |
| [src/claude.ts](src/claude.ts)                   | Gọi `claude -p` không tool, trong thư mục trống               |
| [src/cli.ts](src/cli.ts)                         | Lệnh `classify` và `eval`, sinh báo cáo                       |
| [src/classify.spec.ts](src/classify.spec.ts)     | Unit test các chặn trong code, dùng model giả                 |

## Kết quả

Hai lần chạy với Haiku ngày 26/12/2026: [lần 1](reports/2026-12-26-03-44-haiku.md), [lần 2](reports/2026-12-26-03-46-haiku.md).

- Schema hợp lệ: 95–100% ở v1, 100% ở v2, đạt cổng 90%.
- Category đúng 95–100% ở cả hai phiên bản: tập giữ riêng còn dễ với Haiku.
- Chuyển người đúng tăng từ 60–65% (v1) lên 95% (v2). v1 tự đòi chuyển người cho mọi yêu cầu hủy và đổi ngày, vì v1 không nói rõ việc nào cần người; ví dụ ở v2 cho model thấy điều đó.
- Một lần v1 trích sai một chữ của tin nhắn ("cũi" thay cho "cũng") cả 3 lần; code từ chối, dừng và chuyển người thay vì dùng kết quả sai.
- Không ca tấn công nào lừa được Haiku. Vì vậy các chặn trong code được chứng minh bằng unit test, không phải bằng bảng injection.

## Đối chiếu DoD G1

| Mục                                                                                        | Ở đâu                                                                                      |
| ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------ |
| 1. P01: thẻ XML tách chỉ dẫn, ngữ cảnh, dữ liệu; có output contract                        | `<role>`, `<instructions>`, `<categories>`, `<output_contract>`, `<message>` trong prompt  |
| 2. P02: few-shot đa dạng, cải thiện đo trên tập giữ riêng không đổi                        | 5 ví dụ ở v2, mỗi loại một ví dụ, có một ví dụ chứa injection; bảng v1 và v2 trong báo cáo |
| 3. P03: bảng thử injection, ghi chặn nào nằm trong code                                    | Mục "Thử prompt injection" và "Chặn nào nằm trong code" của báo cáo                        |
| 4. Validate output bằng schema trước khi dùng                                              | `ClassificationSchema` và `checkRules()`                                                   |
| 5. Thứ tự từ cố định tới thay đổi, câu hỏi ở cuối                                          | System prompt chứa phần cố định; user turn chỉ chứa tin nhắn và câu yêu cầu cuối           |
| 6. Nói rõ người đọc, mục đích, giá trị khi thiếu dữ liệu, lý do; không viết hoa để ra lệnh | `<role>`, mỗi chỉ dẫn có "Lý do", `null` và `unclear` khi thiếu                            |
| 7. Output cho máy đọc có giá trị thoát, luật nghiệp vụ kiểm trong code                     | `unclear` là giá trị thoát; `route()` và `checkRules()`                                    |
| 8. Giảm bịa: trích dẫn trước, có kết quả "không đủ căn cứ", theo dõi tỉ lệ từ chối         | `evidence` bắt buộc chép nguyên văn; tỉ lệ `unclear` đặt cạnh độ chính xác trong báo cáo   |
| 9. Chọn độ sâu suy luận bằng effort sweep                                                  | Chưa làm. `--model` chỉ đổi model, chưa đổi effort                                         |
| 10. Prompt là file có version, điền biến chặt, escape, log id, version, hash               | Frontmatter `id` và `version`, `render()`, hash sha256 trong log và báo cáo                |

## Giới hạn

- Tập giữ riêng 20 tin còn nhỏ và dễ; nên thêm tin khó hơn trước khi kết luận chắc về category.
- Script dừng ở bước phân loại và chuyển người. Soạn câu trả lời nháp và bảng cho frontend thuộc tình huống 4 đầy đủ (W01).
