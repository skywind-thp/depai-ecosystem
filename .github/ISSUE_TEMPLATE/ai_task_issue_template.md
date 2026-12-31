---
name: "AI Task"
about: "Giao nhiệm vụ cho ChatGPT, Antigravity hoặc GitHub Copilot"
title: "[AI TASK] &lt;Mô tả ngắn&gt;"
labels: []
assignees: []
---

## 1. Thông tin nhiệm vụ
- **Task ID:** TASK-XXX
- **Loại:** Feature / Bug / Test / Refactor / Review / Docs
- **Ưu tiên:** P0 / P1 / P2 / P3
- **AI phụ trách:** ChatGPT / Antigravity / GitHub Copilot
- **Người phê duyệt:** @username
- **Branch dự kiến:** `feature/TASK-XXX-short-name` (hoặc `fix/...`)
- **Issue liên quan / phụ thuộc:** #...

## 2. Mục tiêu
Mô tả vấn đề cần giải quyết, kết quả mong muốn và lý do thực hiện.

## 3. Bối cảnh và tài liệu
- Đọc `AGENTS.md` và `README.md` trước khi thực hiện.
- Module/file liên quan: `path/to/file`
- Tài liệu/API/ảnh/log tham chiếu: ...
- Hiện trạng hoặc bước tái hiện lỗi (nếu là bug): ...

## 4. Phạm vi công việc
**Được phép:**
- [ ] ...

**Không được phép:**
- ...

**Đầu ra cần bàn giao:**
- ...

## 5. Yêu cầu triển khai cho AI
1. Đọc mã nguồn thực tế, xác định ảnh hưởng và lập kế hoạch ngắn.
2. Chỉ sửa trong phạm vi được giao, tuân thủ `AGENTS.md`.
3. Làm việc trên branch riêng; không commit trực tiếp vào `main`.
4. Bổ sung hoặc cập nhật kiểm thử phù hợp.
5. Kiểm tra diff, ghi rõ các test đã/chưa chạy và lý do.
6. Tạo Pull Request liên kết Issue; không tự merge hoặc deploy.
7. Nếu thiếu dữ liệu, có xung đột hoặc thay đổi vượt phạm vi: báo cáo trước khi tiếp tục phần rủi ro.

## 6. Tiêu chí nghiệm thu
- [ ] Chức năng/lỗi đáp ứng yêu cầu: ...
- [ ] Không làm hỏng hành vi hiện có.
- [ ] Test liên quan đạt (hoặc có giải thích rõ nếu không chạy được).
- [ ] Không chứa secrets hay thay đổi ngoài phạm vi.
- [ ] Pull Request được review và người phụ trách phê duyệt.

## 7. Checklist bàn giao
- [ ] Có branch và commit rõ ràng.
- [ ] Đã tự kiểm tra `git diff`.
- [ ] Có PR liên kết Issue (`Closes #...` nếu phù hợp).
- [ ] Đã ghi kết quả kiểm thử.
- [ ] Đã nêu rủi ro hoặc việc còn tồn đọng.

## 8. Báo cáo kết quả (AI điền sau khi thực hiện)
- **Branch / PR:**
- **File thay đổi:**
- **Tóm tắt thay đổi:**
- **Test đã chạy và kết quả:**
- **Test chưa chạy:**
- **Rủi ro còn lại:**
- **Trạng thái:** Chưa bắt đầu / Đang làm / Chờ review / Hoàn thành
