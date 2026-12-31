# TASKS.md — DePAI Ecosystem (ThienPhong Tech)

## Trạng thái tổng quan
- **GCP / Firebase Project:** `upbeat-antonym-t3zd3` (Starter Tier, `asia-southeast1`)
- **Firestore Enterprise DB:** `depai-ecosystem-db` (`freeTierLimited: true`)
- **Firebase Web App:** `1:900633871557:web:91b9d87bd84c9ccec51cac`
- **Cloud Run Service:** `depai-ecosystem` (`https://depai-ecosystem-900633871557.asia-southeast1.run.app`)
- **Firestore Security Rules:** Đã audit **4/5** và release lên `cloud.firestore/depai-ecosystem-db`

## Phase 3 — Backend / Firestore / Auth & Deploy Cloud Run
- [x] Khởi tạo / kết nối project Google Cloud Starter Tier (`upbeat-antonym-t3zd3`, `asia-southeast1`) và đồng bộ `.firebaserc`
- [x] Đăng ký Firebase Web App (`firebase-applet-config.json`), tạo Firestore Enterprise DB (`depai-ecosystem-db`), bật Firebase Auth Google Sign-In
- [x] Thiết kế schema dữ liệu (`firebase-blueprint.json`) cho `users`, `contact_inquiries`, `partner_requests`
- [x] Soạn thảo & kiểm toán `firestore.rules` (điểm **4/5**) và release lên `cloud.firestore/depai-ecosystem-db`
- [x] Nối Express backend (`server.js`) với `firebase-admin` (lưu `/api/contact`, xác thực Firebase ID token trên `/api/partner-requests` và `/api/my-requests`)
- [x] Tích hợp Firebase Auth (Google Sign-In + popup/webview fallback + localhost guard) và Firestore client SDK:
  - `src/lib/firebase.ts`
  - `src/context/AuthContext.tsx`
  - `src/main.tsx`
  - `src/components/Navbar.tsx`
  - `src/pages/AboutPage.tsx`
  - `src/pages/AuthGatePages.tsx`
  - `src/pages/AcademyPage.tsx`
- [x] Tách runtime/build dependencies trong `package.json` (`node_modules` giảm từ `338M` xuống `81M`), `npx tsc --noEmit && npm run build` thành công
- [x] Deploy Cloud Run (`depai-ecosystem`, `Ready: True`) và authorize các URL Cloud Run trong Firebase Auth domains

## Phase 4 — Review Bảo Mật, Hardening Rules & Sửa Lỗi Admin SDK
- [x] Review bảo mật `firestore.rules`, `server.js`, `src/context/AuthContext.tsx`, `src/pages/AuthGatePages.tsx`
- [x] Chuyển mutation `xp` / `quizScore` / `completedLabs` sang Express Admin SDK (`POST /api/progress` dùng Firestore transaction, giới hạn `xpDelta` `0..50`, `quizScore` `0..1000`, `completedLab` `<= 120` ký tự, tối đa 50 labs)
- [x] Siết [server.js](server.js):
  - Fix lỗi nghiêm trọng `firebase-admin` default import trong ESM (`admin.apps` undefined) sang modular imports (`firebase-admin/app`, `firebase-admin/auth`, `firebase-admin/firestore`) → `/api/health` xác nhận `"firestore": "configured"` trên Cloud Run
  - Kiểm tra email regex chặt chẽ trên `/api/contact` và thêm hậu tố ngẫu nhiên `crypto.randomBytes(3)` vào `ticketId`
  - Bắt buộc `decoded.email_verified === true` trên `/api/partner-requests`
- [x] Cập nhật `src/context/AuthContext.tsx`: `saveProgress` gọi `POST /api/progress` kèm `Authorization: Bearer <idToken>` thay vì ghi trực tiếp bằng client SDK
- [x] Siết `firestore.rules` (qua `firestore-rules-author`):
  - `isDocOwnerByOwnerId()` null-safe (`resource.data.get('ownerId', '') == request.auth.uid`)
  - `isValidDateString()` theo regex ISO-8601 nghiêm ngặt
  - `users/{userId}`: `create` chỉ cho phép `xp == 0`, `quizScore == 0`, `completedLabs` rỗng; `update` khoá bất biến `xp`, `quizScore`, `completedLabs`, `uid`
  - `partner_requests`: yêu cầu `request.auth.token.email_verified == true` và chống giả mạo email
- [x] Re-audit bằng `firebase-rules-auditor` (**4/5** — không còn lỗi critical/major) và release lên `cloud.firestore/depai-ecosystem-db`
- [x] `npx tsc --noEmit && npm run build` thành công, `npm prune --omit=dev` (`node_modules` 81M), redeploy Cloud Run (`depai-ecosystem-00003-6kv`, 100% traffic, `firestore: "configured"`)

## Lưu ý bảo mật nhỏ còn lại (từ `firebase-rules-auditor` — 4/5)
- `users/{userId}`: có thể siết `email` khớp `request.auth.token.email` trên `create`/`update`, hoặc cân nhắc `allow delete: if false` nếu không muốn user tự xoá rồi tạo lại để reset XP về 0.
- `createdAt` / `updatedAt`: hiện kiểm tra ISO-8601 regex; có thể chuyển sang Firestore `Timestamp` + `request.time` nếu cần chống giả mạo timestamp sắp xếp phía client.
- `contact_inquiries/{inquiryId}`: có thể siết regex `ticketId` khớp định dạng `DEPAI-...` hoặc đi qua hoàn toàn `POST /api/contact`.

## Bàn giao (Handoff)
- [x] Phase 4 hoàn tất: `server.js`, `src/context/AuthContext.tsx`, `firestore.rules`, `TASKS.md` (Cloud Run revision `depai-ecosystem-00003-6kv`).
- [ ] **Việc tiếp theo:** Kiểm tra thực tế đăng nhập Google Sign-In + làm Quiz/Lab trên URL Cloud Run thật (`https://depai-ecosystem-900633871557.asia-southeast1.run.app`), chọn custom domain `.cloud.run` (nếu muốn, gợi ý: `depai-ecosystem.cloud.run` hoặc `depai-thp.cloud.run`), và (tuỳ chọn) xử lý các lưu ý bảo mật nhỏ phía trên.
  - **Model đề xuất:** `Orchestrator` / `Gemini Helium` (Thinking: `Low`/`Medium`) cho tinh chỉnh nhỏ hoặc map domain.
  - **Ghi chú:** **Mở New Session** (đã xong Phase 4) để tiết kiệm quota ngữ cảnh.
