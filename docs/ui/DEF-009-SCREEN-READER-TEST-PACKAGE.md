# DEF-009 – Manual Desktop Screen-Reader Test Package & Evidence Template

> **Status: BLOCKED (Awaiting Human Tester & Supported Desktop Environment)**  
> Do **not** mark any scenario `PASS` from automated DOM or Playwright checks. Record only actual spoken announcements and focus behavior observed with a real screen reader.

## 1. Required Test Environment (Choose One)
- **Option A (Windows):** Windows 10/11 + **NVDA** (latest stable) + **Firefox** or **Chrome**
- **Option B (macOS):** macOS + **VoiceOver** (built-in) + **Safari**

### Required Resource / Operator
- A human tester with access to Option A or Option B above.
- For Admin / Builder scenarios (SR-06 to SR-08), run against an isolated staging environment or local Firebase Auth + Firestore Emulators (`node scripts/run-def-008-e2e.mjs` setup pattern; **never** use production credentials or production data).

## 2. Session Metadata (Complete Before Testing)

| Field | Value |
|---|---|
| Tested commit SHA | `PENDING` (baseline at package creation: `e980165e7645c69ce5bf29949d02fdc2cb636c2b`) |
| PR / Branch | PR #16 (`phase-4-6-responsive-accessibility`) |
| Operating system & build | `PENDING` |
| Browser & exact version | `PENDING` |
| Screen reader & exact version | `PENDING` |
| Speech verbosity / braille notes | `PENDING` |
| Test environment (URL / local / emulator) | `PENDING` |
| Tester name / role | `PENDING` |
| Test date (UTC) | `PENDING` |

## 3. Reproducible Test Scenarios

### SR-01 — Landmarks, Headings & Skip Link (`/#/corporate`)
1. Load `/#/corporate` and press `Tab` once.
2. Verify skip link `"Bỏ qua đến nội dung chính"` is announced and moves focus to `#main-content`.
3. Open screen-reader landmark list (NVDA: `D` / Elements List; VoiceOver: `VO+U` Rotor → Landmarks).
4. Verify landmarks: banner (`header`), main navigation (`"Điều hướng chính"`), main (`#main-content`), footer navigation (`"Điều hướng cuối trang"`), and quick dock navigation (`"Truy cập nhanh"`).
5. Navigate headings (`H` / Rotor → Headings) and verify single `h1` and logical hierarchy.

### SR-02 — Global Navigation & Mobile Menu (`/#/corporate` at `375×812` and `1366×768`)
1. At desktop width (`1366×768`), tab through header brand button, navigation links, language switch (`VI`/`EN`), and sign-in button.
2. Verify current page link announces `current page` (`aria-current="page"`).
3. Verify language switch announces pressed state (`aria-pressed`).
4. Narrow viewport to `375×812`. Activate `"Mở menu"` button and verify expanded state (`aria-expanded="true"`), focus entry into `"Điều hướng di động"`, and label change to `"Đóng menu"`. Close menu and verify `aria-expanded="false"`.

### SR-03 — Command Palette (`/#/corporate`)
1. Focus `"Mở bảng lệnh"` button in quick dock (`SuperAppDock`) and press `Enter` (also test shortcut `Ctrl+K` / `Cmd+K`).
2. Verify dialog `"Bảng điều hướng"` opens (`role="dialog"`, `aria-modal="true"`) and initial focus lands on `#command-search`.
3. Type `"faq"` or `"zzzz"` (no match) and confirm polite live-region update (`aria-live="polite"` / `role="status"` `"Không tìm thấy phân hệ phù hợp."`).
4. Clear search, press `Tab` repeatedly and `Shift+Tab` from `#command-search`: confirm focus stays trapped inside the dialog.
5. Press `Escape`: confirm dialog closes and focus returns to `"Mở bảng lệnh"` trigger.

### SR-04 — Corporate FAQ Search & Accordion (`/#/corporate`)
1. Move to `#corporate-faq-search` and verify accessible label (`"Tìm kiếm câu hỏi thường gặp"`).
2. Type `"ZKP"`, verify filtered list updates cleanly.
3. Clear search, tab to category filter buttons and verify pressed/selected state.
4. Activate an FAQ trigger button (`corporate-faq-trigger-*`): confirm screen reader announces collapsed → expanded (`aria-expanded`) and allows reading the associated panel (`corporate-faq-panel-*`).

### SR-05 — About Tabs & Contact Form (`/#/about`)
1. Navigate to the 4-tab bar (`tablist`).
2. Press `ArrowRight`, `ArrowLeft`, `End`, and `Home`. Verify active tab announces `selected` (`aria-selected="true"`), focus follows selection, and the panel content updates.
3. Navigate Contact Form inputs: `#contact-name`, `#contact-email`, `#contact-phone`, `#contact-topic`, `#contact-message`.
4. Verify every input announces its visible label and required state.
5. Trigger validation/submission (isolated/mocked backend only; do not submit to production) and verify error/success status announcements are spoken clearly without duplicate noise.

### SR-06 — Admin Gate & Builder Access States (`/#/admin`, `/#/builder`)
1. **Unauthenticated:** Open `/#/admin` (verify heading + Google Sign-In prompt) and `/#/builder` (verify alert message announcing admin access required).
2. **Non-admin test user (emulator/staging):** Sign in and verify `/#/admin` and `/#/builder` announce denial (`role="alert"`) and do not expose editor controls.
3. **Admin test user (`admin=true`, emulator/staging):** Verify `/#/admin` announces verified admin status and link `"Mở Visual Page Builder"` reaches `/#/builder`.

### SR-07 — Puck Editor Core Controls & Announcements (`/#/builder`)
1. Verify heading (`Visual Page Builder`), mode switcher (`Puck · Core DePAI UI`, `GrapesJS · Landing/Campaign`), and `aria-pressed` state.
2. Focus `"Tên trang"` and `"Slug (không đổi engine sau khi tạo)"` fields and verify labels are announced.
3. Create a draft page and activate `Save Draft`, `Preview`, `Quay lại Editor`, and `Publish`.
4. Verify status banner (`role="status"`) announces draft save version, publish version, and disabled state of the GrapesJS toggle while a Puck page is active.
5. Navigate Version History and activate `"Khôi phục thành draft"`; verify announcement.

### SR-08 — GrapesJS Editor Core Controls & Announcements (`/#/builder`)
1. Activate `"+ Tạo trang mới"`, switch to `GrapesJS · Landing/Campaign` (`aria-pressed="true"`).
2. Verify GrapesJS container and toolbar controls are keyboard-reachable or document exact focus/keyboard traps for remediation.
3. Activate `Save Draft`, `Preview` (verify iframe title `"GrapesJS sanitized preview"` is announced), `Quay lại Editor`, and `Publish`.
4. Verify status announcements (`role="status"`), disabled state of the Puck toggle while a GrapesJS page is active, and Version History restore announcement.

## 4. Evidence Log (To Be Completed by Human Tester)

| ID | Route / Component | Expected Behavior / Announcement | Observed Announcement & Focus Order | Status | Defect ID | Retest |
|---|---|---|---|---|---|---|
| SR-01 | `/#/corporate` Landmarks, h1, skip link | Skip link works; landmarks & heading order logical | `PENDING` | `BLOCKED` | — | — |
| SR-02 | Global nav & mobile menu | `aria-current`, `aria-pressed`, `aria-expanded` spoken accurately | `PENDING` | `BLOCKED` | — | — |
| SR-03 | Command Palette | Dialog announced; focus on `#command-search`; live count/empty; Tab trapped; `Escape` restores focus | `PENDING` | `BLOCKED` | — | — |
| SR-04 | Corporate FAQ search & accordion | Label read; filter updates; `aria-expanded` toggles cleanly | `PENDING` | `BLOCKED` | — | — |
| SR-05 | About tabs & Contact Form | `ArrowLeft/Right`, `Home/End` update `aria-selected`; labels/required/status spoken | `PENDING` | `BLOCKED` | — | — |
| SR-06 | `/#/admin` & `/#/builder` auth states | Unauth, non-admin (`role="alert"`), and admin status announced | `PENDING` | `BLOCKED` | — | — |
| SR-07 | Puck editor & version history | Fields labeled; `aria-pressed`; status notices spoken; lock state announced | `PENDING` | `BLOCKED` | — | — |
| SR-08 | GrapesJS editor & preview iframe | Mode pressed; iframe title spoken; status notices & lock state announced | `PENDING` | `BLOCKED` | — | — |

## 5. Defect Recording Template

| Defect ID | Severity (P0–P3) | Scenario ID | File / Component | Reproduction Steps | Expected vs Observed Announcement | Remediation Status |
|---|---|---|---|---|---|---|
| *(none yet — populate during manual session)* | — | — | — | — | — | — |

## 6. Tester Sign-Off
- **Overall DEF-009 Result:** `BLOCKED` *(update to `PASS` or `FAIL` only after real human testing completes)*
- **Signature / GitHub Handle:** `PENDING`
- **Date:** `PENDING`
- **Attachments (audio transcript / screen recording / notes):** `PENDING`
