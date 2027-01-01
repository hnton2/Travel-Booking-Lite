# TravelMate API

Backend cho TravelMate AI Lite: NestJS 12, database trên Supabase, chạy trên Cloudflare Workers.

## Chạy ở máy cá nhân

Cần Node 22.18 trở lên và Docker đang chạy.

```bash
npm install
npm run db:start            # Supabase local, tự tạo bảng và seed 10 khách sạn, 5 booking
cp .env.example .env
npm run db:status           # copy SECRET_KEY vào SUPABASE_SECRET_KEY trong .env
npm run start:dev
```

- API: http://localhost:3000/api
- Swagger UI: http://localhost:3000/docs
- Supabase Studio: http://localhost:54323

## Endpoint

| Endpoint                                           | Việc                                    | Mã lỗi                                                                                                            |
| -------------------------------------------------- | --------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `GET /api/health`                                  | Kiểm tra server còn sống                |                                                                                                                   |
| `GET /api/hotels?city=&minPrice=&maxPrice=&limit=` | Tìm khách sạn, giá thấp trước           | `VALIDATION_ERROR`                                                                                                |
| `GET /api/hotels/:id`                              | Xem chi tiết                            | `HOTEL_NOT_FOUND`                                                                                                 |
| `POST /api/bookings`                               | Đặt phòng, cần header `Idempotency-Key` | `VALIDATION_ERROR`, `INVALID_STAY_DATES`, `IDEMPOTENCY_KEY_REQUIRED`, `IDEMPOTENCY_KEY_REUSED`, `HOTEL_NOT_FOUND` |
| `GET /api/bookings/:id`                            | Xem booking                             | `BOOKING_NOT_FOUND`                                                                                               |
| `POST /api/bookings/:id/cancel`                    | Hủy booking                             | `BOOKING_NOT_FOUND`, `BOOKING_ALREADY_CANCELLED`                                                                  |
| `GET /docs-json`                                   | API contract dạng OpenAPI               |                                                                                                                   |

Mọi lỗi có cùng một dạng:

```json
{
  "statusCode": 404,
  "code": "HOTEL_NOT_FOUND",
  "message": "Không có khách sạn nào có id \"HT-999\". ..."
}
```

`VALIDATION_ERROR` có thêm `details`, một mảng ghi từng lỗi.

### Quy tắc booking

- Trạng thái chỉ đi một chiều `CONFIRMED → CANCELLED`. Hủy lần hai trả 409 `BOOKING_ALREADY_CANCELLED`.
- Client tạo một UUID cho mỗi lần đặt và gửi trong header `Idempotency-Key`. Gọi lại với cùng key và cùng nội dung thì nhận lại booking cũ ở trạng thái hiện tại. Cùng key nhưng khác nội dung thì trả 422.
- Server tự tính tiền và chốt giá tại lúc đặt. Ngày theo dạng `YYYY-MM-DD`, "hôm nay" tính theo giờ Việt Nam.
- Chưa có đăng nhập và chưa kiểm tra phòng trống.

## Lệnh

| Lệnh                              | Việc                                                        |
| --------------------------------- | ----------------------------------------------------------- |
| `npm run start:dev`               | Chạy trên Node, tự nạp lại khi sửa code                     |
| `npm run dev:worker`              | Chạy trong runtime của Workers, nên thử trước khi deploy    |
| `npm test`                        | Unit test                                                   |
| `npm run test:e2e`                | Test API, chỉ chạy với Supabase local, cần `db:start` trước |
| `npm run lint` / `npm run format` | Kiểm tra / định dạng code                                   |
| `npm run db:reset`                | Xóa database local, chạy lại migration và seed              |
| `npm run db:types`                | Sinh lại `src/supabase/database.types.ts`                   |

Đổi schema: `npx supabase migration new <ten>`, viết SQL, rồi chạy `npm run db:reset` và `npm run db:types`.

## MCP server

[mcp/mcp-server.ts](mcp/mcp-server.ts) cho Claude Code làm việc với dữ liệu thật của app. Server chạy ở máy bạn và chỉ gọi lại API.

| Tool             | Gọi API                         | Quyền cần có      | Mặc định |
| ---------------- | ------------------------------- | ----------------- | -------- |
| `search_hotels`  | `GET /api/hotels`               | `hotels:read`     | Có       |
| `get_booking`    | `GET /api/bookings/:id`         | `bookings:read`   | Có       |
| `cancel_booking` | `POST /api/bookings/:id/cancel` | `bookings:cancel` | Không    |

Chạy API trước (`npm run start:dev`), rồi mở `claude` trong `backend` và đồng ý dùng server `travelmate`: cấu hình có sẵn trong [.mcp.json](.mcp.json). Gõ `/mcp` để xem trạng thái.

Muốn dùng từ mọi thư mục, chạy lệnh này trong `backend` (gỡ bằng `claude mcp remove travelmate --scope user`):

```bash
claude mcp add travelmate --scope user -- node "$PWD/mcp/mcp-server.ts"
```

| Biến                    | Ý nghĩa                                                    | Mặc định                    |
| ----------------------- | ---------------------------------------------------------- | --------------------------- |
| `TRAVELMATE_API_URL`    | API để gọi                                                 | `http://localhost:3000/api` |
| `TRAVELMATE_SCOPES`     | Quyền cấp cho server, cách nhau bằng dấu phẩy              | `hotels:read,bookings:read` |
| `TRAVELMATE_AUDIT_FILE` | File ghi mỗi lần gọi tool. Không đặt thì chỉ ghi ra stderr | Không có                    |

Chỉ cấp `bookings:cancel` khi API đang nối với Supabase local: tool này hủy booking thật và không hoàn tác được. Sửa code hoặc mô tả tool xong thì mở lại phiên Claude Code để nạp bản mới.

Quyền, threat model và số đo chọn tool: [mcp/evidence/](mcp/evidence/). Đo lại bằng `node mcp/evals/run.mjs`.

## Agent

[agent/](agent/) là trợ lý đặt phòng: model đề xuất, vòng lặp trong [agent/src/loop.ts](agent/src/loop.ts) kiểm tra, xin duyệt, chạy tool và dừng đúng giới hạn. Cần API đang chạy (`npm run start:dev`) và lệnh `claude` đã đăng nhập.

```bash
npm run agent -- ask "Khách sạn rẻ nhất có hồ bơi ở Đà Nẵng?"
npm run agent -- plan "2 đêm Hà Nội từ 1/3/2027 rồi 1 đêm Đà Lạt" --max-total 5000000
TRAVELMATE_AGENT_WRITES=1 npm run agent -- run <runId> --approve    # bị dừng giữa chừng thì chạy lại lệnh này
```

Mỗi chế độ có bộ tool và quyền riêng, khai trong [agent/src/runtime.ts](agent/src/runtime.ts). Mặc định agent chỉ đọc. `TRAVELMATE_AGENT_WRITES=1` cho phép đặt và hủy, và chỉ có tác dụng khi API ở localhost. Chỉ bật khi `.env` trỏ tới Supabase local: agent không biết API đang dùng database nào.

Thiết kế, log và kết quả đánh giá: [agent/evidence/](agent/evidence/).

## Bản đã deploy

- API: https://travelmate-api.notoh.workers.dev/api
- Contract: https://travelmate-api.notoh.workers.dev/docs-json (dán vào https://editor.swagger.io để xem dạng trang)
- Database: project Supabase `travelmate` (`ykkilgpcftbhikxapvow`, Singapore), tổ chức L3 AI PLUS
- Worker: `travelmate-api` trên Cloudflare

Deploy lại sau khi sửa code:

```bash
npm run deploy
```

Khi có migration mới, đẩy migration lên trước rồi mới deploy. Lệnh này cần mật khẩu database trong `.env.supabase`:

```bash
set -a; . ./.env.supabase; set +a
npm run db:push
```

Đổi secret: sửa `.env.production` rồi chạy `npx wrangler secret bulk .env.production`. Lệnh này deploy ngay.

## Deploy từ đầu

Dùng khi dựng lại ở tài khoản khác. Hai file `.env.supabase` và `.env.production` nằm trong `.gitignore`, không commit.

1. Tạo project Supabase, rồi liên kết và đẩy migration cùng seed lên:

   ```bash
   npx supabase login
   npx supabase link --project-ref <project-ref>
   npm run db:push
   ```

2. Tạo `.env.production`. Lấy secret key ở phần API Keys trên dashboard, hoặc bằng `npx supabase projects api-keys --reveal`. Thiếu `--reveal` thì key bị che bằng dấu `·` và Worker báo "Invalid API key".

   ```
   SUPABASE_URL=https://<project-ref>.supabase.co
   SUPABASE_SECRET_KEY=sb_secret_...
   ```

3. Thêm domain của frontend vào `CORS_ORIGINS` trong `wrangler.jsonc`.

4. Deploy kèm secret:

   ```bash
   npx wrangler login
   npm run deploy -- --secrets-file .env.production
   ```

## Cấu trúc

```
src/
  main.ts          chạy trên Node
  worker.ts        chạy trên Cloudflare Workers
  setup-app.ts     cấu hình chung cho cả hai và cho test
  common/          dạng lỗi chung, validation
  hotels/          module mẫu, copy cấu trúc này cho module mới
  bookings/        đặt, xem, hủy booking
  supabase/        Supabase client và type của database
mcp/
  mcp-server.ts    MCP server cho Claude Code
agent/
  src/             vòng lặp, tool, kế hoạch và checkpoint
  evals/           bộ nhiệm vụ, cách chấm, kết quả
supabase/
  migrations/      schema
  seed.sql         dữ liệu giả
```
