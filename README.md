# DePAI Ecosystem

Ứng dụng web giới thiệu hệ sinh thái DePAI của ThienPhong Tech.

## Stack

- React 19 + TypeScript
- Vite 6 + Tailwind CSS 4
- Firebase Authentication + Cloud Firestore
- Express 4 + Firebase Admin SDK
- Cloud Run deployment

## Chạy local

Yêu cầu Node.js tương thích với Vite 6 và npm.

```bash
npm ci
npm run dev
```

## Kiểm tra trước khi triển khai

```bash
npm run check
npm start
```

`npm run check` thực hiện TypeScript typecheck và production build. `npm start` chạy Express server; cần chạy build trước để tạo thư mục `dist`.

## Cấu trúc mã nguồn

- `src/App.tsx`: route resolution, application shell, error boundary.
- `src/components/`: navigation, footer, quick dock, command palette và thành phần dùng chung.
- `src/pages/`: các trang chức năng Corporate, Technology, Roadmap, About, RobotOS, Academy và các cổng xác thực.
- `src/context/AuthContext.tsx`: trạng thái Firebase Authentication và hồ sơ học tập.
- `src/lib/firebase.ts`: Firebase client initialization và xử lý lỗi.
- `src/data/siteData.ts`: dữ liệu nội dung tĩnh cho website.
- `server.js`: API Express và Firebase Admin SDK.
- `firestore.rules`: quy tắc truy cập Cloud Firestore.

## Biến cấu hình và dịch vụ

Ứng dụng hiện đọc cấu hình Firebase Web từ `firebase-applet-config.json` và cấu hình project từ `.firebaserc`. Firebase Admin SDK dùng Application Default Credentials của môi trường triển khai. Không commit service-account private key, token, mật khẩu hoặc secret vào repository.

## Ghi chú về dữ liệu mô phỏng

Các màn hình RobotOS, mô phỏng ZKP, telemetry, wallet, sandbox và các số liệu hiệu năng minh họa trên giao diện không được xem là telemetry thực, giao dịch on-chain, kết quả kiểm thử phần cứng hoặc chứng nhận độc lập. Chỉ hiển thị trạng thái LIVE/verified khi có nguồn dữ liệu và cơ chế xác minh tương ứng.

## Bảo mật vận hành

- Firestore Security Rules là lớp bảo vệ dữ liệu; không coi việc ẩn một route trên frontend là phân quyền.
- Quyền quản trị phải được xác thực và kiểm tra phía server bằng IAM hoặc Firebase custom claims.
- API rate limiting dùng bộ đếm Firestore transaction chung giữa các instance; cần bật Firestore TTL cho trường `expiresAt` trong collection `_api_rate_limits` để tự dọn dữ liệu hết hạn.
- Nếu Firestore không sẵn sàng, các API có rate limit sẽ fail closed với HTTP 503 thay vì bỏ qua lớp bảo vệ.
- Không đưa thông tin định danh nội bộ, số liệu vận hành chưa xác minh hoặc cấu hình nhạy cảm vào health endpoint công khai.
