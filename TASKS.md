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

## Lưu ý bảo mật & Review (từ `firebase-rules-auditor` — 4/5)
- `users/{userId}` hiện cho phép owner tự cập nhật `xp` / `quizScore` / `completedLabs` (giới hạn 1MB, list <= 50). Nếu dùng cho bảng xếp hạng hoặc cấp SBT thật, nên chuyển mutation sang server Express Admin SDK.
- `partner_requests`: có thể siết thêm kiểm tra `request.auth.token.email_verified == true` và `resource.data.get('ownerId', '') == request.auth.uid`.
- `isValidDateString`: có thể siết regex ISO-8601 hoặc chuyển sang Firestore `request.time`.

## Bàn giao (Handoff)
- [x] Phase 3 hoàn tất: `firebase-blueprint.json`, `firestore.rules`, `firebase-applet-config.json`, `.firebaserc`, `server.js`, `tsconfig.json`, `package.json`, `src/lib/firebase.ts`, `src/context/AuthContext.tsx`, `src/main.tsx`, `src/components/Navbar.tsx`, `src/pages/AboutPage.tsx`, `src/pages/AuthGatePages.tsx`, `src/pages/AcademyPage.tsx`, `TASKS.md`.
- [ ] **Việc tiếp theo:** Kiểm tra trực quan luồng đăng nhập Google & ghi dữ liệu trên URL Cloud Run thật, chọn custom domain `.cloud.run` (nếu muốn), và (tuỳ chọn) chuyển mutation XP/Quiz sang backend Admin SDK + siết `firestore.rules` lên 5/5.
  - **Model đề xuất:** `Claude Opus 5.5` (Thinking: `High`) nếu review bảo mật lần cuối trước khi phát hành rộng, hoặc `Orchestrator` / `Gemini Helium` (Thinking: `Low`/`Medium`) nếu tinh chỉnh nhỏ.
  - **Ghi chú:** **Mở New Session** (đã xong Phase 3) để tiết kiệm quota ngữ cảnh.
