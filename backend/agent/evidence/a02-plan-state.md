# A02: Kế hoạch và trạng thái

Agent đặt một chuyến đi nhiều chặng. Kế hoạch và tiến độ nằm trong một file JSON. Tiến trình có bị giết giữa chừng thì tiến trình mới đọc file đó và làm tiếp.

- Code: [src/plan.ts](../src/plan.ts), test: [src/plan.spec.ts](../src/plan.spec.ts)
- File trạng thái ở ba thời điểm: [vừa lập kế hoạch](a02-plan.json), [ngay sau khi bị giết](a02-state-after-kill.json), [khi xong](a02-state-final.json)
- Log: [bị giết rồi chạy tiếp](a02-resume.log.md), [lập lại kế hoạch](a04-modes.log.md)

## Trong file có gì

- Mục tiêu, khách, ngân sách. Ngân sách do người dùng đặt, model không đổi được.
- Từng bước, mỗi bước có `doneWhen`: thành phố, ngày, giá trần. Code đọc booking từ API rồi so với `doneWhen`; model nói "xong" thì chưa tính là xong.
- Trạng thái từng bước, mã booking, số lần thử, token và chi phí đã dùng.
- `pending`: lần đặt phòng đã gửi hoặc sắp gửi mà chưa ghi được kết quả.

Mỗi bước là một vòng lặp A01 riêng. Model chỉ nhận mục tiêu, các bước đã xong và bước đang làm, không nhận lại toàn bộ hội thoại cũ.

## Không đặt trùng

Lúc nguy hiểm nhất là khi API đã tạo booking mà file chưa kịp ghi. Cách xử lý:

1. Ghi `pending` ra file, kèm key là mã lần chạy cộng mã bước, ví dụ `e2c2e7df:s2`.
2. Gửi lệnh đặt với `Idempotency-Key` đó.
3. Ghi mã booking và xóa `pending`.

Khi chạy tiếp, code gửi lại đúng lần đặt trong `pending` trước khi hỏi model. Cùng key và cùng nội dung thì API trả lại booking cũ. Nếu để model chọn lại từ đầu, nó có thể chọn khách sạn khác.

## Lần chạy bị giết

Yêu cầu: 2 đêm Hà Nội, 1 đêm Đà Lạt, 2 đêm Hội An, tối đa 7 triệu.

| Lúc                                                | File ghi                  | Database có   |
| -------------------------------------------------- | ------------------------- | ------------- |
| Bị SIGKILL ngay sau khi API tạo booking của bước 2 | s1 xong, s2 còn `pending` | 2 booking     |
| Tiến trình mới chạy xong                           | s1, s2, s3 xong           | 3 booking     |
| Chạy thêm lần nữa                                  | Vẫn xong                  | Vẫn 3 booking |

Trace lúc chạy tiếp: kiểm tra lại s1, gửi lại s2 với key cũ và nhận về BK-4989 đã có, rồi mới làm s3.

## Khi một bước hỏng

Giá Pine Hill trong database local được nâng lên cao hơn giá trần đã duyệt. Agent báo không làm được, lập lại các bước còn lại với giá trần mới rồi dừng. Người dùng xem thay đổi và duyệt lại thì agent mới đặt tiếp ([log, bước 5 đến 8](a04-modes.log.md)).

Bản đầu tiên tự đặt luôn với giá trần mới ([log cũ](a02-replan.log.md)). Mentor nhận xét rằng như vậy là vượt mức người dùng đã duyệt, nên em sửa ở A04.

Kế hoạch được lập lại tối đa 1 lần. Code bắt giữ nguyên thành phố, ngày và tổng ngân sách; không đủ tiền thì dừng và chờ người quyết định. Kế hoạch rỗng cũng dừng kèm lý do, không tính là xong.

## Kiểm bộ test

Em cố tình bỏ phần gửi lại `pending`, và lần đầu test vẫn đạt, vì model giả luôn chọn lại đúng khách sạn cũ. Em thêm ca "chạy tiếp thì model đổi ý", và từ đó bỏ phần này là test hỏng.

## Giới hạn hiện tại

- Mỗi file chỉ nên có một tiến trình chạy; chưa có khóa để chặn hai tiến trình cùng lúc.
- Chỉ có một loại điều kiện hoàn thành là đặt phòng.
- Các chặng đã đặt không tự hủy khi chặng sau không làm được. Người dùng quyết định.

## Chạy lại

```bash
npm run build
node agent/evals/evidence.mjs a02
node agent/evals/evidence.mjs a04   # đổi giá một khách sạn ở local rồi trả lại, đừng chạy cùng lúc với phần khác
```
