## Báo cáo test: <yêu cầu>

**Kết quả:** <ĐẠT | KHÔNG ĐẠT | ĐẠT, CÒN VIỆC MỞ>: <một câu nói người đọc cần biết gì>

| | |
| --- | --- |
| Branch / commit | `<branch>` / `<hash>` (<đã push / chưa push>) |
| Plan | <người dùng duyệt, số câu hỏi đã chốt> |
| Review | <APPROVE sau n vòng; số lỗi đã sửa> |

### Yêu cầu và test
| Quy tắc | Test chứng minh | Mutant |
| --- | --- | --- |
| <quy tắc> | <`@ID` hoặc file: tên test> | <tên mutant> |

### Kiểm chứng
| Bước | Kết quả |
| --- | --- |
| Suite E2E + API | <đạt / tổng; số lỗi đã biết> |
| Coverage contract | <x/y> |
| Unit backend / frontend | <đạt / không> |
| Chạy lặp test mới | <đạt / không> |
| Mutation API / web | <a> / <b> bị bắt |
| Supabase thật | <đạt / Không chạy: lý do> |

### Lỗi app tìm thấy
<mong đợi, thực tế, cách tái hiện, quyết định của người dùng; hoặc "Không có">

### Tài liệu đã cập nhật
<file: nội dung; hoặc "Không cần">

### Còn mở
<phần chưa cover, rủi ro, việc cần người quyết; hoặc "Không có">
