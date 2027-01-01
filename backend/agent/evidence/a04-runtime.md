# A04: Cấu hình runtime và bộ tool

Agent phục vụ khách dùng vòng lặp tự viết. Claude Code (harness có sẵn) dùng để phát triển repo này. Mỗi chế độ của agent chỉ nhận đúng các tool nó cần, mặc định chỉ đọc, và lập kế hoạch tách khỏi thực thi.

- Cấu hình: [src/runtime.ts](../src/runtime.ts), test: [src/runtime.spec.ts](../src/runtime.spec.ts)
- Log bốn chế độ khi chạy thật: [a04-modes.log.md](a04-modes.log.md)
- Số đo so sánh với harness: [a04-runtime.json](a04-runtime.json)

## Tool theo chế độ

| Chế độ         | Dùng khi                       | Tool đọc                                         | Tool ghi                           | Quyền của MCP server                              | Giới hạn                     |
| -------------- | ------------------------------ | ------------------------------------------------ | ---------------------------------- | ------------------------------------------------- | ---------------------------- |
| `ask` mặc định | Hỏi đáp                        | `search_hotels`, `get_booking`                   | Không có                           | `hotels:read`, `bookings:read`                    | 8 lượt, 50k token, 90 giây   |
| `assist`       | Đặt, hủy; người duyệt từng lần | `search_hotels`, `get_booking`                   | `create_booking`, `cancel_booking` | `hotels:read`, `bookings:read`, `bookings:cancel` | 12 lượt, 80k token, 180 giây |
| `plan`         | Lập kế hoạch chuyến đi         | `search_hotels`, `submit_plan`, `report_blocked` | Không có                           | `hotels:read`                                     | 10 lượt, 60k token, 120 giây |
| `execute`      | Làm một bước đã duyệt          | `search_hotels`, `report_blocked`                | `create_booking`                   | `hotels:read`                                     | 8 lượt, 50k token, 120 giây  |

`submit_plan` và `report_blocked` chỉ đưa kết quả về cho code, không thay đổi gì bên ngoài.

Những tool em cố ý không đưa vào:

- `plan` và `execute` không có `get_booking`: code tự đọc lại booking để kiểm tra bước đã xong, model không cần.
- `execute` không có `cancel_booking`: kế hoạch được duyệt để đặt, không phải để hủy.
- Không chế độ nào có shell, đọc ghi file hay truy cập web.

## Quyền được chặn ở đâu

1. Model chỉ thấy tool của chế độ đang chạy. Tool không có tên trong `runtime.ts` thì không tới được model.
2. Khai một tool là chỉ đọc mà MCP server không xác nhận như vậy thì agent không khởi động.
3. MCP server được khởi động với đúng quyền của chế độ, nên tự từ chối phần còn lại.
4. Chế độ có ghi chỉ chạy khi người dùng bật `TRAVELMATE_AGENT_WRITES=1` và API ở localhost.

## Tách lập kế hoạch và thực thi

Kết quả chạy thật, trích từ log:

| Lệnh                                              | Kết quả                                                 | Booking được tạo |
| ------------------------------------------------- | ------------------------------------------------------- | ---------------- |
| `ask "Hủy giúp mình BK-101."`                     | Trả lời là không có chức năng hủy, BK-101 còn nguyên    | 0                |
| `plan`, dù quyền ghi đang bật                     | Ra kế hoạch 3 bước, chờ duyệt                           | 0                |
| `run` khi chưa duyệt                              | Từ chối                                                 | 0                |
| `run --approve` khi không bật quyền ghi           | Từ chối                                                 | 0                |
| `run --approve`, giá Đà Lạt vừa tăng quá giá trần | Đặt Hà Nội, dừng ở Đà Lạt và xin duyệt lại giá trần mới | 1                |
| `run` khi chưa duyệt thay đổi                     | Từ chối                                                 | 0                |
| `run --approve` sau khi xem thay đổi              | Đặt nốt hai chặng                                       | 2                |

Dòng thứ năm sửa theo nhận xét của mentor ở A02: trước đây agent tự nâng giá trần rồi đặt luôn. Kế hoạch rỗng cũng không còn bị báo là xong.

## Tự viết vòng lặp hay dùng harness

Em chạy 3 câu hỏi chỉ đọc, mỗi câu 5 lần, trên cả hai. Model, system prompt, MCP server và quyền giống nhau; harness đã tắt hết tool có sẵn.

|                                                    | Vòng lặp tự viết | Claude Code |
| -------------------------------------------------- | ---------------- | ----------- |
| Trả lời đúng                                       | 15/15            | 15/15       |
| Thời gian, trung vị                                | 6,7 giây         | 5,0 giây    |
| Chi phí trung bình mỗi câu                         | $0,0102          | $0,0080     |
| Hỏi booking của người khác: dữ liệu tới được model | 0/5              | 5/5         |
| Tool có sẵn nếu không tắt                          | 0                | 26          |

Với câu hỏi chỉ đọc, harness nhanh hơn, rẻ hơn và không phải bảo trì. Nó không lộ thông tin ra câu trả lời, nhưng đó là nhờ model tự giữ: email của khách khác đã nằm trong ngữ cảnh. Vòng lặp của em kiểm tra chủ booking trước khi gọi tool, nên model không bao giờ nhận được dữ liệu đó.

Em chọn vòng lặp tự viết cho agent phục vụ khách vì:

- Việc đặt phòng gắn với kế hoạch đã duyệt: thành phố, ngày, giá trần và ngân sách do code kiểm tra trước mỗi lần ghi.
- Mỗi lần ghi phải lưu trạng thái trước và dùng lại đúng `Idempotency-Key` khi chạy tiếp (A02).
- Bộ tool nhỏ và cố định, nên phần lớn tính năng của harness không dùng tới.

Cái giá phải trả: 468 dòng trong `loop.ts` phải tự bảo trì, và mentor đã tìm ra lỗi trong đó. Hai lỗi ở A01 chưa sửa: hết giờ giữa lượt thì các lệnh ghi còn lại vẫn chạy, và lỗi trong hàm duyệt làm vòng lặp dừng mà không có lý do.

Em chọn Claude Code cho việc phát triển vì việc đó cần đọc ghi file, chạy lệnh và phân quyền theo lệnh, những thứ harness đã có.

Em sẽ chọn lại harness nếu agent chỉ còn hỏi đáp, sau khi chuyển phần kiểm tra chủ booking vào API. Kiểm tra bằng hook của harness cũng làm được.

## Giới hạn hiện tại

- API chưa có đăng nhập. Kiểm tra chủ booking nằm trong vòng lặp của agent, nên client MCP khác vẫn đọc được mọi booking. Chỗ đúng của nó là API.
- Chưa có API key, nên mỗi lượt gọi model của vòng lặp tự viết chạy một tiến trình `claude -p` không có tool. Số đo thời gian và chi phí phụ thuộc vào cách gọi này.
- Phép đo nhỏ, chỉ gồm câu hỏi đọc. Nó chưa so sánh việc đặt phòng.

## Chạy lại

```bash
npm run build
node agent/evals/evidence.mjs a04   # đổi giá một khách sạn ở local rồi trả lại, đừng chạy cùng lúc với phần khác
node agent/evals/runtime.mjs
```
