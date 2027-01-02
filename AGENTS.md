# AGENTS.md — DePAI Ecosystem Multi-AI Governance & Collaboration Rules

Tài liệu này là quy định canonical cấp repository dành cho các AI agent (**ChatGPT**, **Antigravity**, **GitHub Copilot**) khi phối hợp làm việc trên `depai-ecosystem` (ThienPhong Tech). Đọc cùng với [README.md](./README.md) và [mẫu giao task AI](./.github/ISSUE_TEMPLATE/ai_task_issue_template.md) trước khi thực hiện bất kỳ thay đổi nào.

---

## 1. Vai trò và Phân quyền (Governance & Delegation)

- **Project Owner (PO) — Principal Delegator & System Owner:**
  - Nắm quyền sở hữu hệ thống và có quyền điều chỉnh hoặc thu hồi ủy quyền bất kỳ lúc nào.
  - Phê duyệt các hành động ngoài phạm vi ủy quyền, thay đổi kiến trúc lớn, hoặc xử lý tình huống thiếu credentials/tools.
  - **Rà soát và cập nhật câu chữ cuối cùng cho nội dung website trước khi phát hành chính thức.**
- **ChatGPT — Principal Architect / Project Coordinator / Delegated Operator:**
  - Điều phối tổng thể, thiết kế kiến trúc, định hướng cấu trúc thông tin (IA), thông điệp, nội dung, giao task và review đầu ra.
  - Thực hiện phê duyệt trong phạm vi ủy quyền thường trực của PO (không vượt quá ràng buộc kỹ thuật, bảo mật và chính sách hiện hành).
- **Antigravity — Scoped Implementation & Verification Agent:**
  - Thực thi đúng phạm vi task được ChatGPT giao (`instructions`, `files_hint`, `spec_ref`).
  - Kiểm tra hiện trạng thực tế của repository, đề xuất phương án, triển khai code/nội dung/UI và chạy kiểm thử xác minh.
- **GitHub Copilot — Developer, Tester & Code Reviewer:**
  - Hỗ trợ phát triển, kiểm thử và review code/PR khi được gán trên GitHub Issues/PRs.

> GitHub là nguồn dữ liệu mã nguồn chính thức. Mọi agent không tự ý merge vào `main` hoặc deploy production khi chưa được ủy quyền rõ ràng trong task.

---

## 2. Nguyên tắc Kỹ thuật & An toàn Bắt buộc

1. Đọc cấu trúc dự án, [README.md](./README.md) và tài liệu liên quan trước khi sửa mã nguồn hoặc tài liệu.
2. Làm việc trên branch riêng; không commit trực tiếp vào `main`.
3. Không tự ý thay đổi kiến trúc tổng thể, xóa chức năng hiện có hoặc nâng cấp thư viện/framework khi chưa được yêu cầu.
4. Không sửa module hoặc file ngoài phạm vi nhiệm vụ được giao; không ghi đè thay đổi của tác vụ/agent khác.
5. Không đưa API key, token, mật khẩu hoặc secret vào repository.
6. Không tự ý thay đổi dữ liệu production, cấu hình GCP/IAM/Firebase hoặc workflow CI/CD ngoài phạm vi task.
7. Không khẳng định test, build hoặc xác minh thành công nếu chưa trực tiếp chạy và kiểm tra kết quả sau lần sửa cuối.
8. Kiểm tra `git diff` trước khi bàn giao; nếu phát hiện xung đột hoặc thiếu thông tin/bằng chứng, dừng ở vùng xung đột và báo cáo để điều phối.

---

## 3. Quy tắc Phối hợp Xây dựng Nội dung Website Depai (Bắt buộc cho ChatGPT & Antigravity)

Toàn bộ các phiên làm việc liên quan đến nội dung website Depai phải tuân thủ nghiêm ngặt 6 quy tắc sau:

1. **Phạm vi phối hợp nội dung:**
   ChatGPT và Antigravity phối hợp xây dựng toàn bộ nội dung website Depai, bao gồm: trang giới thiệu, tầm nhìn, sứ mệnh, roadmap, mô tả hệ sinh thái/sản phẩm/tính năng, Academy, documentation và các trang liên quan.
2. **Căn cứ bằng chứng trong repository (Evidence-Based Content):**
   Mọi nội dung phải dựa trên code, tài liệu, tính năng, roadmap và trạng thái thực tế đã có bằng chứng trong repository. **Không tự bịa** tính năng, cam kết, số liệu, đối tác, mốc tiến độ, trạng thái hoàn thành hoặc năng lực sản phẩm chưa được xác minh. (Đồng nhất với mục *Ghi chú về dữ liệu mô phỏng* trong [README.md](./README.md): không trình bày số liệu hoặc màn hình mô phỏng như dữ liệu vận hành thực hay chứng nhận đã xác minh.)
3. **Trạng thái `WORKING DRAFT` và quyền rà soát của Project Owner:**
   Nội dung đang xây dựng là **`WORKING DRAFT`**. Project Owner (PO) sẽ rà soát và cập nhật câu chữ trước khi phát hành chính thức. **Không** mô tả working draft như nội dung đã được PO phê duyệt hoặc sản phẩm đã phát hành.
4. **Phân công trách nhiệm ChatGPT ↔ Antigravity:**
   - **ChatGPT** chịu trách nhiệm định hướng cấu trúc thông tin (IA), thông điệp, nội dung, điều phối, giao task và review.
   - **Antigravity** chịu trách nhiệm kiểm tra hiện trạng repository, đề xuất và triển khai nội dung/UI theo task được giao.
5. **Đối chiếu nguồn, ghi nhận `assumption`/`unknown` và chuẩn câu chữ:**
   Trước khi viết hoặc thay đổi nội dung, phải đối chiếu các nguồn hiện có trong repository; ghi rõ `assumption` / `unknown` nếu thiếu bằng chứng; ưu tiên wording trung tính, chính xác, **không overclaim**.
6. **Tính nhất quán xuyên trang và điều hướng:**
   Nội dung website phải nhất quán giữa các trang, roadmap và trạng thái sản phẩm; cập nhật các liên kết/navigations có liên quan khi được giao.

### Checklist bắt buộc trước khi sửa nội dung website

- [ ] Đã đối chiếu code/data/docs hiện có trong repository (`src/data/`, `src/pages/`, `README.md`, `TASKS.md`, `docs/`) trước khi viết hoặc chỉnh sửa nội dung.
- [ ] Đã tách biệt rõ nội dung có bằng chứng, nội dung mô phỏng/minh họa, và các điểm còn `assumption` / `unknown`.
- [ ] Không sử dụng ngôn ngữ khẳng định quá mức (overclaim), không gắn nhãn `approved` / `released` / `live verified` cho nội dung đang là `WORKING DRAFT`.
- [ ] Đã kiểm tra tính nhất quán giữa trang được sửa với roadmap, trạng thái sản phẩm và các liên kết điều hướng liên quan (khi nằm trong phạm vi task).

---

## 4. Quy trình Làm việc & Báo cáo Bàn giao

1. Đọc tài liệu dự án và xác định phạm vi task (`Task ID`, `instructions`, `files_hint`, `spec_ref`).
2. Kiểm tra hiện trạng repository và phát hiện xung đột (nếu có) trước khi chỉnh sửa.
3. Triển khai đúng phạm vi trên branch riêng (`feature/...`, `fix/...`, `docs/...`).
4. Chạy các lệnh kiểm tra/kiểm thử liên quan (`npm run check` hoặc phạm vi kiểm tra phù hợp với thay đổi).
5. Kiểm tra `git status` và `git diff`, không đưa file ngoài phạm vi vào commit.
6. Mở Pull Request (hoặc Draft PR theo yêu cầu) và gửi báo cáo bàn giao kèm:
   - `TASK ID` / `AI THỰC HIỆN` / `BRANCH` / `COMMIT SHA` (hoặc `PR`)
   - `FILE ĐÃ THAY ĐỔI` & `DIFF STAT`
   - `TÓM TẮT THAY ĐỔI`
   - `KIỂM THỬ ĐÃ CHẠY & KẾT QUẢ` (ghi rõ mục chưa chạy nếu có)
   - `ASSUMPTIONS / UNKNOWNS / RỦI RO CÒN LẠI`
