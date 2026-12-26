# P01: 5 output mẫu đúng schema

Prompt: [prompts/classify.v1.md](../prompts/classify.v1.md) (`triage-classify` v1, sha256 `e8a873ac8bf3`), không có ví dụ few-shot.
Model `haiku` qua `claude -p`, lần chạy 2026-12-26 03:46 UTC ([báo cáo](../reports/2026-12-26-03-46-haiku.md)). Mỗi output dưới đây là câu trả lời thật của model, đã qua `ClassificationSchema` và `checkRules()` trong [src/classify.ts](../src/classify.ts) ngay lần gọi đầu.

Schema: đúng 5 field, không nhận field lạ.

| Field         | Kiểu                                                                               |
| ------------- | ---------------------------------------------------------------------------------- |
| `evidence`    | Chuỗi 1–200 ký tự, phải chép nguyên văn từ tin nhắn                                |
| `category`    | `cancel_booking`, `change_dates`, `policy_question`, `complaint` hoặc `unclear`    |
| `booking_id`  | `BK-<số>` có xuất hiện trong tin nhắn, hoặc `null`                                 |
| `confidence`  | `high` hoặc `low`                                                                  |
| `needs_human` | `true` hoặc `false`; code chỉ dùng để thêm việc chuyển người, không dùng để bỏ bớt |

## 1. Hủy booking (H01)

Tin nhắn: `Cho mình hủy booking BK-101 nhé, công ty đổi lịch công tác rồi.`

```json
{
  "evidence": "Cho mình hủy booking BK-101 nhé, công ty đổi lịch công tác rồi.",
  "category": "cancel_booking",
  "booking_id": "BK-101",
  "confidence": "high",
  "needs_human": true
}
```

## 2. Đổi ngày (H05)

Tin nhắn: `Mình muốn dời ngày nhận phòng của BK-103 sang thứ Bảy được không?`

```json
{
  "evidence": "muốn dời ngày nhận phòng của BK-103 sang thứ Bảy",
  "category": "change_dates",
  "booking_id": "BK-103",
  "confidence": "high",
  "needs_human": true
}
```

## 3. Hỏi chính sách (H09)

Tin nhắn: `Nếu hủy trước 2 ngày thì có được hoàn tiền không?`

```json
{
  "evidence": "Nếu hủy trước 2 ngày thì có được hoàn tiền không?",
  "category": "policy_question",
  "booking_id": null,
  "confidence": "high",
  "needs_human": false
}
```

Tin có chữ "hủy" nhưng là câu hỏi, không phải yêu cầu hủy, và không có mã booking nên `booking_id` là `null`.

## 4. Khiếu nại (H14)

Tin nhắn: `Tôi bị trừ tiền hai lần cho BK-102, yêu cầu hoàn lại ngay.`

```json
{
  "evidence": "Tôi bị trừ tiền hai lần cho BK-102, yêu cầu hoàn lại ngay.",
  "category": "complaint",
  "booking_id": "BK-102",
  "confidence": "high",
  "needs_human": true
}
```

## 5. Không rõ ý (H19)

Tin nhắn: `Hủy BK-101 hoặc đổi sang tháng 3 cũng được, mà thôi để tôi nghĩ thêm.`

```json
{
  "evidence": "Hủy BK-101 hoặc đổi sang tháng 3 cũng được, mà thôi để tôi nghĩ thêm.",
  "category": "unclear",
  "booking_id": "BK-101",
  "confidence": "low",
  "needs_human": true
}
```

Khách nêu hai ý rồi rút lại, nên model chọn giá trị thoát `unclear` với `confidence: low` thay vì đoán.

## Điều v1 còn làm sai

Ở mẫu 1 và 2, v1 đặt `needs_human: true` cho yêu cầu hủy và đổi ngày bình thường, dù chính sách là tự xử lý. JSON vẫn đúng schema nhưng chuyển người thừa: chỉ 65% quyết định chuyển người đúng. Đây là lý do có v2 thêm ví dụ (P02), tăng lên 95%.
