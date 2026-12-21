# Ronaldo – Deadline PWA

App quản lý deadline cá nhân. Chạy trên trình duyệt, cài được thành app trên máy tính và điện thoại.

- **Backend:** ASP.NET Core 10 (Minimal API) + EF Core + PostgreSQL
- **Frontend:** React 19 + TypeScript + Vite + Tailwind CSS, cài được như app (PWA)
- **Đăng nhập:** Google, phiên lưu bằng cookie HttpOnly
- **Chi phí:** 0đ (Render free + Neon free)


## Cấu trúc thư mục

```
ronaldo/
├── server/Ronaldo.Api/
│   ├── Program.cs              Đăng ký service + thứ tự middleware
│   ├── Auth/                   Đăng nhập Google, cookie, đăng xuất mọi thiết bị
│   ├── Data/                   DbContext (lọc dữ liệu theo user), kết nối DB
│   ├── Models/                 Bảng AppUser, Deadline
│   ├── Contracts/              Dữ liệu vào/ra của API + kiểm tra hợp lệ
│   ├── Endpoints/              Các API: /api/auth/*, /api/deadlines/*
│   ├── Security/               Chống CSRF, header bảo mật, giới hạn tần suất
│   └── Services/               Việc chạy ngầm (dọn thùng rác sau 30 ngày)
│
├── client/src/
│   ├── api/                    Hàm gọi API
│   ├── hooks/                  State: user đang đăng nhập, danh sách deadline, theme
│   ├── components/             Thẻ deadline, form, thanh tab, video...
│   ├── pages/                  Trang đăng nhập, trang danh sách
│   ├── utils/                  Xử lý ngày giờ, lọc danh sách
│   └── types/                  Kiểu dữ liệu
│
├── tests/Ronaldo.Api.Tests/    Test tự động: chặn xem dữ liệu người khác, CSRF, luồng thêm/xóa
├── Ronaldo.slnx                Mở bằng Visual Studio / Rider
├── Dockerfile                  Build React + ASP.NET thành 1 image để deploy Render
└── .github/workflows/backup.yml  Sao lưu database hằng tuần
```

**Quy tắc bảo mật quan trọng nhất** nằm ở `Data/AppDbContext.cs`: mọi truy vấn bảng `Deadlines` tự lọc theo người đang đăng nhập. Đừng gọi `IgnoreQueryFilters()` trong code xử lý request.


## Chạy trên máy

### 1. Cài công cụ

- [.NET SDK 10](https://dotnet.microsoft.com/download/dotnet/10.0)
- [Node.js 22](https://nodejs.org)
- Công cụ migration (chỉ cần khi sửa bảng): `dotnet tool install --global dotnet-ef`

### 2. Tạo database trên Neon

1. Đăng ký [neon.tech](https://neon.tech) (free, không cần thẻ), tạo project.
2. Bấm **Connect**, copy chuỗi kết nối. App nhận cả hai dạng:
   `postgresql://user:password@host/dbname?sslmode=require` hoặc `Host=...;Database=...;Username=...;Password=...`.

### 3. Tạo OAuth Client trên Google Cloud Console

1. [console.cloud.google.com](https://console.cloud.google.com) → tạo project mới (không bật billing).
2. **OAuth consent screen**: chọn External, điền tên app và email. Scopes để mặc định (`openid`, `email`, `profile`). Không upload logo.
3. **Credentials → Create credentials → OAuth client ID → Web application**.
   Authorized redirect URIs:
   - `http://localhost:5173/signin-google` (chạy trên máy)
   - `https://<tên-app>.onrender.com/signin-google` (sau khi deploy)
4. Chuyển trạng thái từ **Testing** sang **In production**.

### 4. Lưu khóa bí mật (không ghi vào appsettings.json)

```bash
cd server/Ronaldo.Api
```

```bash
dotnet user-secrets set "ConnectionStrings:Default" "Host=...;Database=...;Username=...;Password=...;SSL Mode=Require"
```

```bash
dotnet user-secrets set "Google:ClientId" "xxx.apps.googleusercontent.com"
```

```bash
dotnet user-secrets set "Google:ClientSecret" "GOCSPX-..."
```

### 5. Chạy

App tự tạo bảng (chạy migration) mỗi lần khởi động. Khi sửa class trong `Models/`, tạo migration mới:

```bash
dotnet ef migrations add TenThayDoi --output-dir Data/Migrations
```

Mở 2 terminal để chạy backend và frontend.

```bash
cd server/Ronaldo.Api && dotnet run
```

```bash
cd client && npm install && npm run dev
```

Mở **http://localhost:5173**. Vite tự chuyển các request `/api`, `/login`, `/signin-google` sang backend ở cổng 5080.


## Chạy test

Test dùng PostgreSQL thật: mỗi lần chạy tạo một database tạm rồi xóa đi.

```bash
RONALDO_TEST_DB="Host=localhost;Username=postgres;Password=matkhau" dotnet test Ronaldo.slnx
```

Không đặt `RONALDO_TEST_DB` thì test dùng `Host=localhost;Username=postgres;Password=devpass`.
Có thể trỏ sang một database Neon riêng cho test nếu máy không cài Postgres.


## Deploy lên Render (free)

1. Đẩy code lên GitHub (repo private cũng được).
2. [render.com](https://render.com) → **New → Web Service** → chọn repo → Runtime: **Docker** → Instance type: **Free**.
3. Thêm Environment Variables (dấu `:` đổi thành `__`):

   | Key | Value |
   | --- | --- |
   | `ConnectionStrings__Default` | chuỗi kết nối Neon |
   | `Google__ClientId` | Client ID |
   | `Google__ClientSecret` | Client Secret |

4. Deploy xong, thêm `https://<tên-app>.onrender.com/signin-google` vào Authorized redirect URIs bên Google (bước 3 ở trên).
5. **Giữ app không ngủ:** đăng ký [cron-job.org](https://cron-job.org) (free), tạo job gọi `https://<tên-app>.onrender.com/health` mỗi 10 phút.
   Render free ngủ sau 15 phút không có request; một app chạy 24/7 tốn khoảng 744 giờ/tháng, vừa trong 750 giờ free.
   Giới hạn này Render có thể đổi, kiểm tra lại trang giá trước khi dựa vào.

## Backup

Workflow `.github/workflows/backup.yml` chạy 2h sáng Chủ nhật (giờ VN), lưu file backup 90 ngày trong tab Actions.
Cần tạo secret `NEON_DATABASE_URL` (Settings → Secrets and variables → Actions) với chuỗi kết nối dạng URL:
`postgresql://user:password@host/dbname?sslmode=require`.

Khôi phục: `pg_restore --clean --no-owner -d "<chuỗi kết nối>" ronaldo-YYYY-MM-DD.dump`

## Video góc app

Đặt file vào `client/public/media/` với tên `ronaldo.mp4` (ưu tiên, nhẹ) hoặc `ronaldo.gif`. Nên dưới 3MB. App thử MP4 trước, không có thì dùng GIF, không có cả hai thì ẩn khung.
Thư mục này bị `.gitignore` bỏ qua; muốn file lên bản deploy thì thêm bằng `git add -f client/public/media/<tên file>`.
Không có file thì app tự ẩn khung video.


## Đã làm (MVP) và còn lại

- [x] Đăng nhập Google, đăng xuất, đăng xuất khỏi mọi thiết bị
- [x] Thêm / sửa / xóa deadline, đánh dấu xong, thùng rác (hoàn tác, tự xóa hẳn sau 30 ngày)
- [x] Danh sách Hôm nay / Tuần này / Tất cả, đếm ngược, tô màu theo mức gấp
- [x] Giao diện tối/sáng, responsive điện thoại + máy tính, phím tắt N để thêm
- [x] Cài được như app (PWA), video góc app
- [ ] v2: SignalR realtime, tag, ưu tiên, checklist con, deadline lặp lại, thông báo đẩy, offline
- [ ] v3: nhập nhanh một dòng, nhận nội dung từ app khác, chia sẻ, thống kê
