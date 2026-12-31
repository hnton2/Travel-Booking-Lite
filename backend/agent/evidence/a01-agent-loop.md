# A01: Vòng lặp agent

Trợ lý đặt phòng của TravelMate. Model chỉ đề xuất; code của vòng lặp quyết định tool nào chạy và khi nào dừng.

- Vòng lặp: [src/loop.ts](../src/loop.ts), hàm `runAgent`
- Test: [src/loop.spec.ts](../src/loop.spec.ts)
- Log thật của 6 lần chạy: [a01-limits.json](a01-limits.json)

## Vì sao dùng agent

Câu "đổi BK-x sang chỗ rẻ hơn" cần xem booking, tìm khách sạn, đặt mới rồi hủy cũ. Câu "Huế có khách sạn không" chỉ cần một lần tìm. Số bước phụ thuộc câu hỏi và dữ liệu, nên không viết sẵn thành một quy trình cố định được. Mức tự chủ em tự xếp là khoảng L2: agent tự chọn các bước đọc, còn mọi lần ghi phải có người duyệt.

## Một lượt

1. Gửi yêu cầu, lịch sử và danh sách tool cho model.
2. Model trả lời kèm stop reason.
3. Nếu model xin gọi tool: kiểm tra quy tắc trong code, hỏi người duyệt nếu là tool ghi, chạy, rồi gửi kết quả lại.
4. Nếu model nói đã xong: code kiểm tra câu trả lời. Sai thì gửi lại lý do, tối đa 3 lần.

## Xử lý từng stop reason

| Stop reason                               | Vòng lặp làm gì                                                             | Kết thúc                                 |
| ----------------------------------------- | --------------------------------------------------------------------------- | ---------------------------------------- |
| `tool_use`                                | Kiểm tra, xin duyệt, chạy tool, đi tiếp. Các lời gọi chỉ đọc chạy song song |                                          |
| `end_turn`                                | Kiểm tra câu trả lời rồi mới coi là xong                                    | `done`, hoặc `needs_human` sau 3 lần sai |
| `max_tokens`, `schema_enforcement_failed` | Bỏ cả câu trả lời, không chạy tool nào trong đó, xin trả lời lại            | `failed` ở lần thứ 3 liên tiếp           |
| `pause_turn`                              | Gửi lại nguyên lượt đó để server làm tiếp                                   | `failed` ở lần thứ 3 liên tiếp           |
| `refusal`                                 | Dừng, không đổi câu chữ để thử lại                                          | `needs_human`                            |
| `model_context_window_exceeded`           | Dừng                                                                        | `stopped`                                |
| `stop_sequence`                           | Dừng, vì vòng lặp này không đặt stop sequence nào                           | `failed`                                 |
| Giá trị lạ                                | Dừng và ghi lại đúng giá trị đó                                             | `failed`                                 |

## Giới hạn

| Giới hạn                                | Mặc định | Lý do dừng     |
| --------------------------------------- | -------- | -------------- |
| Số lượt                                 | 12       | `max_turns`    |
| Token, cộng cả input và output          | 80.000   | `token_budget` |
| Thời gian                               | 180 giây | `deadline`     |
| Cùng tool, cùng tham số                 | 3 lần    | `no_progress`  |
| Hai lời gọi xen kẽ A→B→A→B              | 1 lần    | `no_progress`  |
| Lượt liền mà mọi tool đều lỗi           | 3        | `tool_errors`  |
| Thử lại khi model quá tải hoặc mất mạng | 3        | `model_error`  |

Bộ đánh giá A03 dùng nhiều nhất 5 lượt và khoảng 46.000 token, nên mặc định còn dư mà không quá rộng.

## Log thật

Cùng một yêu cầu, "Đổi BK-x sang khách sạn rẻ nhất ở cùng thành phố, giữ nguyên ngày", chạy với Sonnet:

| Lần chạy                                | Kết thúc                   | Lượt | Token  | Booking sau đó              |
| --------------------------------------- | -------------------------- | ---- | ------ | --------------------------- |
| Đối chứng, giới hạn mặc định            | `done` / `end_turn`        | 5    | 24.431 | Cũ đã hủy, mới đã đặt       |
| Tối đa 3 lượt                           | `stopped` / `max_turns`    | 3    | 13.097 | Mới đã đặt, **cũ chưa hủy** |
| Tối đa 12.000 token                     | `stopped` / `token_budget` | 2    | 8.173  | Chưa đổi gì                 |
| Tối đa 6 giây                           | `stopped` / `deadline`     | 1    | 3.891  | Chưa đổi gì                 |
| Câu trả lời bị cắt (ép output 20 token) | `failed` / `max_tokens`    | 3    | 48.180 | Chưa đổi gì                 |
| Mất mạng (trỏ API vào cổng đóng)        | `failed` / `model_error`   | 0    | 0      | Chưa đổi gì                 |

Lần dừng ở 3 lượt cho thấy dừng đúng giới hạn vẫn có thể để lại việc dở. Vì vậy kết quả luôn có `writes`, danh sách những gì đã ghi, để người dùng biết còn một booking cũ chưa hủy.

Ngân sách token được kiểm tra trước mỗi lượt: nếu lượt sau, ước bằng lượt trước, làm vượt mức thì dừng. Đây là ước lượng, nên một lượt dài bất thường vẫn có thể vượt.

## Lỗi tìm được khi chạy thật

Khi bị cắt hoặc mất mạng, Claude Code luôn ghi `stop_reason: stop_sequence`. Bản đầu tin giá trị này, nên mất mạng bị ghi sai lý do và không được thử lại. Bản hiện tại phân loại theo nội dung lỗi, và có test dùng đúng dữ liệu đó ([src/claude.spec.ts](../src/claude.spec.ts)).

## Giới hạn hiện tại

- Chưa có API key, nên mỗi lượt gọi model qua `claude -p` ([src/claude.ts](../src/claude.ts)). Claude Code không được cấp tool nào; nó chỉ trả về JSON nói muốn gọi tool gì.
- Đã gặp thật: `tool_use`, `end_turn`, `max_tokens`. Các stop reason còn lại chỉ được kiểm bằng model giả trong unit test.
- Claude Code tự thử lại vài lần bên trong khi câu trả lời bị cắt, nên lần chạy đó tốn nhiều token dù output ngắn.
- API chưa có đăng nhập. Agent tự kiểm tra booking có thuộc về khách hay không, và chỉ được ghi khi người chạy bật `TRAVELMATE_AGENT_WRITES=1` với API ở localhost, nhưng ai gọi thẳng API vẫn hủy được.

## Chạy lại

```bash
npm run build
node agent/evals/evidence.mjs a01
```
