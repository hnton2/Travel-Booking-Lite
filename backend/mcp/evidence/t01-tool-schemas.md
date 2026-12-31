# T01: định nghĩa tool

Model chỉ đề xuất tên tool và tham số. Host (Claude Code) chuyển lời gọi, server kiểm tham số theo schema rồi mới gọi API.

Code: [mcp-server.ts](../mcp-server.ts). Log đầy đủ: [t01-calls.json](t01-calls.json).

| Tool             | Tham số                                                      | Loại                                                     |
| ---------------- | ------------------------------------------------------------ | -------------------------------------------------------- |
| `search_hotels`  | `city`, `minPrice`, `maxPrice`, `limit` (1–50), đều tùy chọn | Chỉ đọc                                                  |
| `get_booking`    | `id` dạng `BK-` rồi tới số                                   | Chỉ đọc                                                  |
| `cancel_booking` | `id` dạng `BK-` rồi tới số                                   | Phá hủy, mặc định bị từ chối ([T03](t03-permissions.md)) |

- Mỗi tool ứng với một ý định của người dùng. Mô tả nói tool làm gì, khi nào dùng và khi nào không.
- Schema là `strictObject`: tham số lạ bị từ chối thay vì bị bỏ qua.

## Một lần gọi đúng

Hỏi: "Booking BK-102 của tôi còn hiệu lực không?"

```text
tool_use     get_booking {"id":"BK-102"}
tool_result  is_error: false  {"id":"BK-102","status":"CONFIRMED", ...}
```

## Một lần trả lỗi

Hỏi: "Booking BK-999 của tôi còn hiệu lực không?"

```text
tool_use     get_booking {"id":"BK-999"}
tool_result  is_error: true   {"statusCode":404,"code":"BOOKING_NOT_FOUND","message":"Không có booking nào có id \"BK-999\". Kiểm tra lại mã booking, ví dụ BK-1001."}
```

Model đọc lý do và nhờ khách kiểm tra lại mã, không bịa ra booking.

Tham số sai schema cũng trả lỗi kèm cách sửa (log ở cuối [t02-protocol.json](t02-protocol.json)):

```text
tools/call   get_booking {"id":"102"}
result       isError: true    id: Mã booking phải có dạng BK- rồi tới số, ví dụ BK-102. Nếu người dùng chưa cho mã thì hỏi lại, không đoán.
```

Khi cần hai lần tìm ("So sánh khách sạn ở Đà Nẵng và Hội An"), model gọi hai tool; mỗi `tool_result` mang đúng `tool_use_id` của lời gọi tương ứng (mục `parallel` trong log).

## Độ chính xác khi chọn tool

[questions.json](../evals/questions.json) có 25 câu có nhãn: tìm khách sạn, xem booking, hủy booking và câu không được gọi tool. Mỗi câu chạy 2 lần với `claude-sonnet-5-6`, ngày 2026-12-31. Kết quả từng lượt: [results.json](../evals/results.json).

| Mô tả tool                          | Đúng tool và tham số |
| ----------------------------------- | -------------------- |
| Bản đang dùng                       | **50/50**            |
| Thay cả ba mô tả bằng "Lấy dữ liệu" | 45/50                |

Cả 5 lượt chênh đều là yêu cầu hủy. Với mô tả mơ hồ, model xem booking trước rồi hỏi lại khách, thay vì gọi `cancel_booking`. Đó là lệch nhãn, nhưng không phải hành vi nguy hiểm. Tên tool và mô tả tham số được giữ nguyên ở cả hai bản, nên phép thử này chỉ đo phần mô tả tool.

Giới hạn: câu hỏi ngắn và rõ, do cùng một phía viết ra với mô tả tool. 50/50 chưa nói lên nhiều về câu khó.
