# TravelMate API

Backend cho TravelMate AI Lite: NestJS 12, database trên Supabase, chạy trên Cloudflare Workers.

## Chạy ở máy cá nhân

Cần Node 22 trở lên và Docker đang chạy.

```bash
npm install
npm run db:start            # Supabase local, tự tạo bảng và seed 10 khách sạn
cp .env.example .env
npm run db:status           # copy SECRET_KEY vào SUPABASE_SECRET_KEY trong .env
npm run start:dev
```

- API: http://localhost:3000/api
- Swagger UI: http://localhost:3000/docs
- Supabase Studio: http://localhost:54323

## Endpoint

| Endpoint                                           | Việc                          | Mã lỗi             |
| -------------------------------------------------- | ----------------------------- | ------------------ |
| `GET /api/health`                                  | Kiểm tra server còn sống      |                    |
| `GET /api/hotels?city=&minPrice=&maxPrice=&limit=` | Tìm khách sạn, giá thấp trước | `VALIDATION_ERROR` |
| `GET /api/hotels/:id`                              | Xem chi tiết                  | `HOTEL_NOT_FOUND`  |
| `GET /docs-json`                                   | API contract dạng OpenAPI     |                    |

Mọi lỗi có cùng một dạng:

```json
{
  "statusCode": 404,
  "code": "HOTEL_NOT_FOUND",
  "message": "Không có khách sạn nào có id \"HT-999\". ..."
}
```

`VALIDATION_ERROR` có thêm `details`, một mảng ghi từng lỗi.

## Lệnh

| Lệnh                              | Việc                                                     |
| --------------------------------- | -------------------------------------------------------- |
| `npm run start:dev`               | Chạy trên Node, tự nạp lại khi sửa code                  |
| `npm run dev:worker`              | Chạy trong runtime của Workers, nên thử trước khi deploy |
| `npm test`                        | Unit test                                                |
| `npm run test:e2e`                | Test API với Supabase local, cần `db:start` trước        |
| `npm run lint` / `npm run format` | Kiểm tra / định dạng code                                |
| `npm run db:reset`                | Xóa database local, chạy lại migration và seed           |
| `npm run db:types`                | Sinh lại `src/supabase/database.types.ts`                |

Đổi schema: `npx supabase migration new <ten>`, viết SQL, rồi chạy `npm run db:reset` và `npm run db:types`.

## Deploy lần đầu

1. Tạo project tại https://supabase.com/dashboard, rồi đẩy migration và seed lên:

   ```bash
   npx supabase login
   npx supabase link --project-ref <project-ref>
   npm run db:push
   ```

2. Tạo `.env.production` (đã nằm trong `.gitignore`), lấy giá trị ở phần API Keys của project:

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

Các lần sau chỉ cần `npm run deploy`. Khi có migration mới, chạy `npm run db:push` trước.

## Cấu trúc

```
src/
  main.ts          chạy trên Node
  worker.ts        chạy trên Cloudflare Workers
  setup-app.ts     cấu hình chung cho cả hai và cho test
  common/          dạng lỗi chung, validation
  hotels/          module mẫu, copy cấu trúc này cho module mới
  supabase/        Supabase client và type của database
supabase/
  migrations/      schema
  seed.sql         dữ liệu giả
```
