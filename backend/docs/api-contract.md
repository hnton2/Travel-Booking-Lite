# TravelMate API contract

Bản trong repo của [Claude Doc "TravelMate API contract"](https://claude.ai/artifact/8STALbLkoKDKYvHHh4ouYx), chép ngày 2026-12-27. Khi contract đổi, sửa cả hai nơi; test e2e lấy file này làm chuẩn.

## Tổng quan

API có 5 endpoint để tìm khách sạn và đặt, xem, hủy booking, cùng `GET /health` để kiểm tra server còn sống. Bản đang chạy thật trên Cloudflare. Contract này mô tả đúng hành vi của bản đã deploy; điểm nào nhóm muốn đổi thì ghi ở mục Cần nhóm chốt.

| Môi trường  | Base URL                                       |
| ----------- | ---------------------------------------------- |
| Đã deploy   | `https://travelmate-api.notoh.workers.dev/api` |
| Máy cá nhân | `http://localhost:3000/api`                    |

Bản OpenAPI đầy đủ ở `https://travelmate-api.notoh.workers.dev/docs-json`. Khi chạy ở máy, Swagger UI có sẵn ở `http://localhost:3000/docs`.

### Quy ước chung

- Request và response là JSON UTF-8, tên field viết camelCase.
- Tiền là số nguyên VND, không có phần lẻ, ví dụ `950000`.
- Ngày nhận và trả phòng là chuỗi `YYYY-MM-DD`. "Hôm nay" tính theo giờ Việt Nam.
- Thời điểm như `createdAt` là chuỗi ISO 8601 theo UTC.
- Mã khách sạn dạng `HT-001`, mã booking dạng `BK-1002`. Cả hai là chuỗi, không phải số.
- Chưa có đăng nhập: mọi endpoint đều gọi được không cần token.
- CORS chỉ mở cho `http://localhost:5173` và `http://localhost:3001`.

## Lỗi

Mọi lỗi có cùng một dạng, và client rẽ nhánh theo `code`, không theo `message`. `message` viết cho người và LLM đọc, nói lỗi gì và nên làm gì tiếp, nên có thể đổi câu chữ.

```json
{
  "statusCode": 404,
  "code": "HOTEL_NOT_FOUND",
  "message": "Không có khách sạn nào có id \"HT-999\". Hãy tìm lại bằng GET /api/hotels."
}
```

`details` là mảng chuỗi, chỉ có ở `VALIDATION_ERROR` và `INVALID_STAY_DATES`, mỗi phần tử một lỗi.

| code                        | HTTP | Khi nào                                                                                                           |
| --------------------------- | ---- | ----------------------------------------------------------------------------------------------------------------- |
| `VALIDATION_ERROR`          | 400  | Field sai kiểu hoặc sai định dạng, thiếu field bắt buộc, có field lạ, hoặc header `Idempotency-Key` sai định dạng |
| `INVALID_STAY_DATES`        | 400  | Ngày nhận phòng trước hôm nay, hoặc ngày trả phòng không sau ngày nhận                                            |
| `IDEMPOTENCY_KEY_REQUIRED`  | 400  | Đặt phòng mà thiếu header `Idempotency-Key`                                                                       |
| `BAD_REQUEST`               | 400  | Body không phải JSON hợp lệ                                                                                       |
| `HOTEL_NOT_FOUND`           | 404  | Không có khách sạn với mã đã gửi                                                                                  |
| `BOOKING_NOT_FOUND`         | 404  | Không có booking với mã đã gửi                                                                                    |
| `NOT_FOUND`                 | 404  | Sai đường dẫn hoặc sai method                                                                                     |
| `BOOKING_ALREADY_CANCELLED` | 409  | Hủy một booking đã hủy                                                                                            |
| `IDEMPOTENCY_KEY_REUSED`    | 422  | Dùng lại một `Idempotency-Key` cho nội dung đặt phòng khác                                                        |
| `INTERNAL_ERROR`            | 500  | Lỗi phía server; thử lại sau, nếu lặp lại thì báo BE                                                              |

## Khách sạn

### GET /hotels

Tìm khách sạn, giá thấp xếp trước; cùng giá thì xếp theo mã. Mọi tham số đều tùy chọn, và tham số để trống như `?maxPrice=` được coi như không lọc.

| Query      | Kiểu          | Quy tắc                                                                                       |
| ---------- | ------------- | --------------------------------------------------------------------------------------------- |
| `city`     | chuỗi         | Có dấu hay không dấu đều được, khớp một phần: `da nang`, `Đà Nẵng` và `nang` cho cùng kết quả |
| `minPrice` | số nguyên VND | Từ 0, tính cả giá bằng đúng mức này                                                           |
| `maxPrice` | số nguyên VND | Từ 0, tính cả giá bằng đúng mức này                                                           |
| `limit`    | số nguyên     | 1–50, mặc định 20                                                                             |

Ví dụ: `GET /hotels?city=da%20nang&maxPrice=1000000` trả về 2 khách sạn.

```json
{
  "items": [
    {
      "id": "HT-002",
      "name": "Han River",
      "city": "Đà Nẵng",
      "address": "88 Bạch Đằng, Hải Châu",
      "description": "Bên bờ sông Hàn, đi bộ tới cầu Rồng.",
      "pricePerNight": 780000,
      "rating": 4.2,
      "amenities": ["wifi", "breakfast"]
    },
    {
      "id": "HT-001",
      "name": "Sea View",
      "pricePerNight": 950000,
      "...": "..."
    }
  ],
  "total": 2
}
```

`total` là tổng số khách sạn khớp bộ lọc. Khi `total` lớn hơn số phần tử trong `items` thì danh sách đã bị `limit` cắt. Không khớp gì thì trả `{ "items": [], "total": 0 }` với mã 200.

Lỗi: `VALIDATION_ERROR`.

### GET /hotels/{id}

Trả về một khách sạn, cùng dạng với mỗi phần tử trong `items` ở trên.

| Field           | Kiểu           | Ghi chú                                                                        |
| --------------- | -------------- | ------------------------------------------------------------------------------ |
| `id`            | chuỗi          | Ví dụ `HT-001`                                                                 |
| `name`          | chuỗi          |                                                                                |
| `city`          | chuỗi          | Viết có dấu, ví dụ `Đà Nẵng`                                                   |
| `address`       | chuỗi          |                                                                                |
| `description`   | chuỗi          | Có thể rỗng                                                                    |
| `pricePerNight` | số nguyên VND  | Giá mỗi đêm                                                                    |
| `rating`        | số hoặc `null` | Từ 0 đến 5, một chữ số thập phân                                               |
| `amenities`     | mảng chuỗi     | Seed hiện dùng `wifi`, `pool`, `breakfast`, `gym`, `parking`, `spa`, `bicycle` |

Lỗi: `HOTEL_NOT_FOUND`.

## Booking

Trạng thái booking chỉ đi một chiều, từ `CONFIRMED` sang `CANCELLED`; không có bước chờ thanh toán hay đặt lại. Server tự tính tiền và chốt giá tại lúc đặt, nên giá khách sạn đổi sau đó không ảnh hưởng booking cũ.

### POST /bookings

Đặt phòng, trả về booking mới với mã 201.

| Field        | Kiểu         | Quy tắc                                             |
| ------------ | ------------ | --------------------------------------------------- |
| `hotelId`    | chuỗi        | Mã khách sạn có thật                                |
| `checkIn`    | `YYYY-MM-DD` | Ngày có thật, không trước hôm nay theo giờ Việt Nam |
| `checkOut`   | `YYYY-MM-DD` | Sau `checkIn` ít nhất một ngày                      |
| `guestName`  | chuỗi        | 1–100 ký tự, khoảng trắng hai đầu bị bỏ             |
| `guestEmail` | chuỗi        | Email hợp lệ, server đổi về chữ thường              |

Mọi field đều bắt buộc. Gửi thêm field khác, kể cả giá, sẽ bị trả `VALIDATION_ERROR`.

```http
POST /api/bookings
Content-Type: application/json
Idempotency-Key: 4f1c2b9e-8d3a-4c57-9b1e-2a6f0d7c3e15

{
  "hotelId": "HT-001",
  "checkIn": "2027-02-10",
  "checkOut": "2027-02-12",
  "guestName": "Nguyễn Văn An",
  "guestEmail": "an@example.com"
}
```

Lỗi: `VALIDATION_ERROR`, `INVALID_STAY_DATES`, `IDEMPOTENCY_KEY_REQUIRED`, `IDEMPOTENCY_KEY_REUSED`, `HOTEL_NOT_FOUND`.

#### Idempotency-Key

Client tạo một UUID cho mỗi lần đặt phòng và gửi nó trong header `Idempotency-Key`. Khi request bị timeout, mất mạng hay người dùng bấm hai lần, client gửi lại đúng key đó và đúng nội dung đó, và sẽ không tạo booking trùng. Key dài 1–255 ký tự ASCII, không có khoảng trắng.

| Key gửi lên       | Nội dung      | Kết quả                                           |
| ----------------- | ------------- | ------------------------------------------------- |
| Chưa dùng bao giờ | bất kỳ        | Tạo booking mới, 201                              |
| Đã dùng           | giống lần đầu | Trả lại booking đã tạo ở trạng thái hiện tại, 201 |
| Đã dùng           | khác lần đầu  | `IDEMPOTENCY_KEY_REUSED`, 422                     |
| Không gửi         | bất kỳ        | `IDEMPOTENCY_KEY_REQUIRED`, 400                   |

Nhiều request cùng key tới cùng lúc vẫn chỉ tạo một booking. "Trạng thái hiện tại" nghĩa là nếu booking đã bị hủy thì lần gửi lại nhận về `CANCELLED`.

### GET /bookings/{id}

Trả về một booking.

Lỗi: `BOOKING_NOT_FOUND`.

### POST /bookings/{id}/cancel

Hủy booking, không cần body, trả về booking với `status` là `CANCELLED` và mã 200. Hủy lần hai trả `BOOKING_ALREADY_CANCELLED` với mã 409; hai lệnh hủy tới cùng lúc thì một lệnh nhận 200, lệnh kia nhận 409.

Lỗi: `BOOKING_NOT_FOUND`, `BOOKING_ALREADY_CANCELLED`.

### Dạng Booking

Cả ba endpoint booking trả về cùng một dạng.

```json
{
  "id": "BK-1002",
  "status": "CONFIRMED",
  "hotel": { "id": "HT-001", "name": "Sea View", "city": "Đà Nẵng" },
  "checkIn": "2027-02-10",
  "checkOut": "2027-02-12",
  "nights": 2,
  "pricePerNight": 950000,
  "totalPrice": 1900000,
  "guestName": "Nguyễn Văn An",
  "guestEmail": "an@example.com",
  "createdAt": "2026-12-22T03:15:42.118+00:00",
  "cancelledAt": null
}
```

| Field                     | Kiểu                         | Ghi chú                                                           |
| ------------------------- | ---------------------------- | ----------------------------------------------------------------- |
| `id`                      | chuỗi                        | Booking mới bắt đầu từ `BK-1002`; seed dùng `BK-101` đến `BK-105` |
| `status`                  | `CONFIRMED` hoặc `CANCELLED` |                                                                   |
| `hotel`                   | object                       | `id`, `name`, `city` của khách sạn                                |
| `checkIn`, `checkOut`     | `YYYY-MM-DD`                 |                                                                   |
| `nights`                  | số nguyên                    | Số đêm, bằng `checkOut` trừ `checkIn`                             |
| `pricePerNight`           | số nguyên VND                | Giá đã chốt lúc đặt                                               |
| `totalPrice`              | số nguyên VND                | `pricePerNight` nhân `nights`                                     |
| `guestName`, `guestEmail` | chuỗi                        |                                                                   |
| `createdAt`               | ISO 8601 UTC                 |                                                                   |
| `cancelledAt`             | ISO 8601 UTC hoặc `null`     | Có giá trị khi và chỉ khi `status` là `CANCELLED`                 |

## Cần nhóm chốt

Các điểm dưới đây **chưa có trong API**. Mỗi điểm được chốt sẽ thêm field hoặc mã lỗi vào contract này.

- **Phòng trống.** API chưa kiểm tra, nên một khách sạn nhận được vô số booking cho cùng một ngày. Muốn chặn thì cần số phòng của mỗi khách sạn và một mã lỗi mới khi hết phòng.
- **Đăng nhập.** Chưa có, nên ai biết mã booking cũng xem được tên, email và hủy được. Chấp nhận được khi chỉ dùng dữ liệu giả.
- **Danh sách booking của một khách.** Hiện chỉ xem được từng booking theo mã. Tình huống 2 ở tuần 3 cần AI tìm được "booking Đà Nẵng của tôi", ví dụ bằng `GET /bookings?guestEmail=`.
- **Hủy sau ngày nhận phòng.** Hiện vẫn hủy được booking đã qua ngày nhận phòng. Cần quyết định có chặn không.
- **Hủy qua AI ở tuần 3.** Theo lộ trình, AI chỉ tạo yêu cầu hủy chờ xác nhận, và endpoint xác nhận đòi mã một lần chỉ hiện trên web. Luồng hủy trong contract sẽ đổi khi làm phần này.
- **Số khách.** Booking chưa có số khách hay số phòng; mỗi booking hiểu là một phòng.
- **Domain của frontend khi deploy.** Cần biết để mở CORS.
