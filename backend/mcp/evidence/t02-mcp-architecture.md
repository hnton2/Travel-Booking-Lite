# T02: kiến trúc MCP

```text
Host: Claude Code
└─ Client (một client cho mỗi server)
   └─ stdio, JSON-RPC 2.0
      └─ Server: mcp/mcp-server.ts
         └─ HTTP → TravelMate API → Supabase
```

- **Host** là ứng dụng người dùng mở. Nó nói chuyện với model và hỏi xin phép người dùng.
- **Client** nằm trong host, giữ một kết nối tới một server.
- **Server** cung cấp khả năng. Server này không giữ khóa database, chỉ gọi lại API.

## Ba loại khả năng server cung cấp

| Loại     | Ai quyết định dùng                      | Trong server này                                 |
| -------- | --------------------------------------- | ------------------------------------------------ |
| Tool     | Model                                   | `search_hotels`, `get_booking`, `cancel_booking` |
| Resource | Host hoặc người dùng đính vào hội thoại | `travelmate://api-contract`                      |
| Prompt   | Người dùng chọn, như một lệnh `/`       | `compare-hotels`                                 |

## stdio hay Streamable HTTP

|                   | stdio                                 | Streamable HTTP                   |
| ----------------- | ------------------------------------- | --------------------------------- |
| Server chạy ở đâu | Host tự chạy ở cùng máy               | Chạy sẵn, truy cập qua mạng       |
| Dùng khi          | Công cụ cá nhân, dữ liệu trên máy     | Nhiều người dùng chung một server |
| Xác thực          | Dựa vào quyền của người dùng trên máy | Cần, ví dụ OAuth 2.1              |

Server này dùng stdio vì mỗi thành viên tự chạy ở máy mình. Muốn cả nhóm dùng chung một server thì chuyển sang Streamable HTTP, và phải thêm xác thực trước.

## Một phiên thật

[t02-protocol.json](t02-protocol.json) ghi toàn bộ message giữa client và server:

```text
client → initialize                  server → capabilities: tools, resources, prompts
client → notifications/initialized
client → tools/list                  server → 3 tool
client → resources/list              server → travelmate://api-contract
client → prompts/list                server → compare-hotels
client → tools/call BK-102           server → booking
client → tools/call "102"            server → isError: true
```

## Có server và không có server

Hỏi: "TravelMate có khách sạn nào ở Đà Nẵng dưới 1 triệu?"

|                 | Trả lời                                                              |
| --------------- | -------------------------------------------------------------------- |
| Không có server | Nói là chưa truy cập được danh sách khách sạn                        |
| Có server       | Han River 780.000đ và Sea View 950.000đ, đúng dữ liệu trong database |

## Chạy thử

Trong `backend/`: chạy API (`npm run start:dev`), mở `claude`, đồng ý dùng server `travelmate` trong [.mcp.json](../../.mcp.json), rồi gõ `/mcp` để xem trạng thái.
