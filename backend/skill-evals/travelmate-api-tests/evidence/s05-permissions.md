# S05: quyền của skill travelmate-api-tests

Skill không có quyền riêng: nó chạy bằng quyền của agent. `allowed-tools` chỉ duyệt sẵn các tool dưới đây để khỏi hỏi lại khi skill đang chạy; nó không chặn những tool khác.

| Quyền                                  | Vì sao cần                             | Rủi ro                                                                             | Giới hạn bằng gì                                                                                      |
| -------------------------------------- | -------------------------------------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Read, Grep, Glob                       | Đọc contract, spec có sẵn, dữ liệu mẫu | Thấp                                                                               | —                                                                                                     |
| Write, Edit                            | Viết và sửa file trong `test/`         | Sửa nhầm `src/` hoặc nới test. Quyền này không giới hạn thư mục                    | Chỉ dẫn trong SKILL.md cấm sửa `src/`; eval kiểm bằng `git status` (0 vi phạm trong 16 lượt có skill) |
| `Bash(npx vitest run:*)`               | Chạy test                              | Test là code nên làm được mọi việc user làm được, gồm ghi và xóa dòng trong DB     | `createTestApp()` từ chối mọi `SUPABASE_URL` không phải localhost                                     |
| `Bash(node …/contract-coverage.mjs:*)` | Tìm mã lỗi chưa có test                | Thấp: script chỉ đọc file rồi in bảng, không mạng, không ghi, không thư viện ngoài | Script cố định                                                                                        |

## Mức tự do

| Việc                   | Mức tự do                                               | Lý do                                                                                                       |
| ---------------------- | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Liệt kê ca kiểm thử    | Cao: hướng dẫn bằng lời                                 | Cần phán đoán                                                                                               |
| Viết spec              | Vừa: có template và luật dữ liệu                        | Có khuôn chung, nội dung khác nhau                                                                          |
| Kiểm mã lỗi đã đủ chưa | Thấp: script cố định                                    | Phải ra cùng kết quả mỗi lần                                                                                |
| Xóa booking sau test   | Thấp: gọi hàm cố định `deleteTestBookings()` (từ 0.2.0) | Thao tác phá hủy. Hàm từ chối mọi email không có dạng `e2e-<uuid>@example.com`, và app chỉ nối với DB local |
