# AGENTS.md — Quy tắc thực thi cho Antigravity (chế độ 1 worker)

Tệp `SPEC.md` là nguồn sự thật duy nhất về kiến trúc và nghiệp vụ. ChatGPT (orchestrator) điều phối, đánh giá và ra quyết định qua MCP Cloudflare; Antigravity chỉ thực thi trên nhánh Git riêng của từng task.

## Ranh giới bắt buộc
- KHÔNG sửa trực tiếp trên `main`, KHÔNG merge vào `main`, KHÔNG deploy production.
- KHÔNG gọi `record_decision`, `create_task` hoặc `split_task` (server cũng chặn cứng quyền này).
- KHÔNG đẩy hoặc nộp nội dung file `.env`, khóa bí mật (`*.pem`, `*.key`, `*.p12`, `*.jks`), API key, token hoặc mật khẩu.
- Mọi thay đổi chỉ giới hạn đúng phạm vi `instructions` và `acceptance_criteria` của task đang giữ.

## Quy trình thực thi chuẩn cho mỗi task
1. **Nhận việc:** Gọi `claim_next_task`.
   - Đọc kỹ `latest_decision` (nếu có) — nhất là `rationale` và `fix_instructions` khi làm lại sau `REQUEST_CHANGES` hoặc `AUTO_CHECK_FAILED`.
   - Nếu `status` không còn phù hợp hoặc thiếu thông tin đặc tả, gọi `report_blocker` thay vì tự suy đoán.
2. **Tách nhánh Git:** Chuyển sang đúng `branch_name` được cấp (`git checkout -B <branch_name>` từ `main` hoặc kéo tiếp nhánh cũ khi sửa lại), gọi `heartbeat_lease` khi làm task kéo dài.
3. **Sửa code & kiểm thử cục bộ (Pre-Review Gate):**
   - Chỉnh sửa gọn trong phạm vi task (ưu tiên 1–3 file liên quan).
   - Chạy đầy đủ các lệnh kiểm tra sẵn có của dự án (ví dụ lint, typecheck, test, build) và lưu log cuối cùng vào `/tmp/task_test.log`.
   - Nếu mã thoát (`exit_code`) khác `0`, tự sửa tại chỗ cho tới khi xanh rồi mới commit; không gửi diff đang lỗi test lên để tránh làm tốn lượt duyệt của ChatGPT Go.
4. **Tự phản biện chỉ đọc (Read-only Self-Review):**
   - Mở 1 lượt/phiên Antigravity chỉ đọc trên `git diff main...HEAD`, KHÔNG sửa code trong bước này.
   - Rà 4 điểm: (a) sót tiêu chí nghiệm thu, (b) lỗi biên/race condition, (c) nguy cơ lộ secret hoặc bypass auth, (d) có chạm các cờ `touches_prod`, `schema_migration`, `destructive_delete`, `auth_change`, `billing_change`, `security_bypass` hay không.
   - Tóm tắt ngắn gọn kết quả (tối đa 600 ký tự) để truyền vào `--self-review`.
5. **Commit & đóng gói bằng chứng đã lọc secret:**
   - Commit sạch mọi thay đổi (`git status` không còn file rác liên quan task).
   - Chạy:
     ```bash
     python3 scripts/prepare_evidence.py \
       --base main \
       --log-file /tmp/task_test.log \
       --exit-code 0 \
       --test-summary "lint/typecheck/test pass" \
       --self-review "Đủ tiêu chí nghiệm thu; không đổi auth hay schema." \
       --risk-flags "" \
       --out /tmp/task_evidence.json
     ```
   - Nếu script trả mã thoát `2` (phát hiện mẫu secret trong diff hoặc chạm file nhạy cảm): **DỪNG NGAY**, không nộp diff thô; xóa secret khỏi lịch sử commit/worktree hoặc gọi `report_blocker` (hoặc nộp kèm cờ `secret_in_diff` để hệ thống tự `ESCALATE`).
6. **Nộp kết quả:** Đọc `/tmp/task_evidence.json` và truyền thẳng các trường vào `submit_result` (kèm `task_id`). Sau đó báo ngắn gọn `task_id`, `commit_sha`, `exit_code` và chờ lượt duyệt của ChatGPT Go.
