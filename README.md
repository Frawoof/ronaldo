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
│   ├── Models/                 Bảng AppUser, Deadline, Tag, SubjectNote, DeadlineShare, PushDevice, ReminderLog
│   ├── Contracts/              Dữ liệu vào/ra của API + kiểm tra hợp lệ
│   ├── Endpoints/              Các API: auth, deadlines, tags, notes, shares, settings, push, events
│   ├── Security/               Chống CSRF, header bảo mật, giới hạn tần suất
│   └── Services/
│       ├── Push/               Thông báo đẩy: lịch nhắc, nhắc lại sau, tóm tắt buổi sáng
│       ├── Realtime/           Báo thiết bị khác tải lại khi dữ liệu đổi (Server-Sent Events)
│       ├── RecurrenceCalculator.cs  Tính kỳ sau của deadline lặp lại
│       └── TrashCleanupService.cs   Dọn thùng rác sau 30 ngày
│
├── client/src/
│   ├── sw.ts                   Service worker: cache giao diện, nhận thông báo đẩy
│   ├── api/                    Hàm gọi API
│   ├── hooks/                  State: user, deadline, tag, note, cài đặt, thông báo, đồng bộ
│   ├── components/             Thẻ deadline, form, thanh tab, video...
│   │   └── notes/              Mục Ghi chú: danh sách môn, thẻ note, ô soạn note, bảng điểm
│   ├── pages/                  Trang đăng nhập, trang danh sách
│   ├── utils/                  Ngày giờ, lọc danh sách, gõ nhanh, thống kê, nhận chia sẻ (có *.test.ts)
│   └── types/                  Kiểu dữ liệu
│
├── tests/Ronaldo.Api.Tests/    Test tự động: chặn xem dữ liệu người khác, CSRF, luồng thêm/xóa
├── Ronaldo.slnx                Mở bằng Visual Studio / Rider
├── Dockerfile                  Build React + ASP.NET thành 1 image để deploy Render
└── .github/workflows/backup.yml  Sao lưu database hằng tuần
```

**Quy tắc bảo mật quan trọng nhất** nằm ở `Data/AppDbContext.cs`: mọi truy vấn các bảng `Deadlines`, `Tags`, `SubjectNotes`, `PushDevices` tự lọc theo người đang đăng nhập.
Chỉ hai nơi được gọi `IgnoreQueryFilters()`, và cả hai phải tự lọc theo người dùng:
- các service chạy ngầm trong `Services/` (không có người đăng nhập), lọc theo `UserId`;
- `Data/SharedDeadlineQueries.cs` (đọc deadline người khác chia sẻ cho mình), lọc theo `SharedWithUserId`. Chỉ đọc, không sửa.

Ngoài hai chỗ đó, đừng bao giờ gọi `IgnoreQueryFilters()`.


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

Frontend (bộ tách câu gõ nhanh, thống kê, nhận chia sẻ):

```bash
cd client && npm test
```

Backend: test dùng PostgreSQL thật: mỗi lần chạy tạo một database tạm rồi xóa đi.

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
   | `WebPush__PublicKey` | khóa VAPID công khai (xem mục Thông báo đẩy) |
   | `WebPush__PrivateKey` | khóa VAPID bí mật |
   | `WebPush__Subject` | `mailto:email-cua-ban@gmail.com` |

4. Deploy xong, thêm `https://<tên-app>.onrender.com/signin-google` vào Authorized redirect URIs bên Google (bước 3 ở trên).
5. **Giữ app không ngủ:** đăng ký [cron-job.org](https://cron-job.org) (free), tạo job gọi `https://<tên-app>.onrender.com/health` mỗi 10 phút.
   Render free ngủ sau 15 phút không có request; một app chạy 24/7 tốn khoảng 744 giờ/tháng, vừa trong 750 giờ free.
   Giới hạn này Render có thể đổi, kiểm tra lại trang giá trước khi dựa vào.

## Thông báo đẩy

Cần một cặp khóa VAPID (miễn phí, tạo 1 lần, dùng mãi):

```bash
npx web-push generate-vapid-keys
```

Lệnh in ra `Public Key` và `Private Key`. Lưu vào Render (bảng ở trên) và vào máy mình:

```bash
dotnet user-secrets set "WebPush:PublicKey" "<Public Key>"
```

```bash
dotnet user-secrets set "WebPush:PrivateKey" "<Private Key>"
```

Private Key là bí mật: không commit, không gửi cho ai. Đổi cặp khóa thì mọi thiết bị phải bật lại thông báo.
Thiếu khóa thì app vẫn chạy, chỉ tắt tính năng thông báo.

Bật trên từng thiết bị: Cài đặt (biểu tượng bánh răng) → **Bật thông báo** → **Gửi thử**.
- **iPhone/iPad:** chỉ nhận được khi app đã "Thêm vào MH chính" và mở từ đó (iOS 16.4 trở lên).
- **Android, máy tính:** bật được ngay trong Chrome/Edge.

Server kiểm tra mỗi phút: nhắc theo các mốc đã chọn của từng deadline, nhắc lại khi bấm "Nhắc lại sau 1 giờ"
trên thông báo, và gửi tóm tắt buổi sáng theo giờ đã chọn (múi giờ lấy theo máy đang dùng).


## Backup

Workflow `.github/workflows/backup.yml` chạy 2h sáng Chủ nhật (giờ VN), lưu file backup 90 ngày trong tab Actions.
Cần tạo secret `NEON_DATABASE_URL` (Settings → Secrets and variables → Actions) với chuỗi kết nối dạng URL:
`postgresql://user:password@host/dbname?sslmode=require`.

Khôi phục: `pg_restore --clean --no-owner -d "<chuỗi kết nối>" ronaldo-YYYY-MM-DD.dump`

## Tiếng SIUUU, video góc màn hình

Cách dễ nhất: **Cài đặt → Video & âm thanh → Chọn file…** cho video góc màn hình (MP4/WebM/GIF, tối đa 60MB)
và tiếng SIUUU (MP3/M4A/WAV, tối đa 5MB). File lưu ngay trên thiết bị đó (IndexedDB), không tải lên server,
nên mỗi máy chọn riêng.

Video có nút loa để bật/tắt tiếng, nút ✕ để ẩn, và kéo được đi bất kỳ đâu trên màn hình (nút + cũng vậy).
Vị trí được nhớ trên từng máy.

Không chọn file thì app dùng `client/public/media/ronaldo.mp4` / `ronaldo.gif` / `siuuu.mp3` nếu có;
không có tiếng nào thì phát tiếng chuông ăn mừng tự tạo.
Thông báo khi app đóng thì trình duyệt luôn dùng tiếng mặc định; riêng Android đổi được trong
Cài đặt → Ứng dụng → Chrome → Thông báo → mục của trang web → Âm thanh.


## Loại deadline, sắp xếp, tóm tắt hằng ngày

- Mỗi deadline là **Bài nộp** (bài tập, báo cáo, bài nhóm...) hoặc **Kiểm tra** (lịch kiểm tra / thi).
  Tab "Kiểm tra" chỉ hiện bài kiểm tra chưa xong. Gõ nhanh có chữ "thi", "kiểm tra", "giữa kỳ"... tự chọn loại Kiểm tra.
- Số nhỏ trên mỗi mục menu = số việc chưa xong trong mục đó (mục Ghi chú: tổng số note).
- Sắp xếp: Gần hạn nhất · Quan trọng nhất (rồi gần hạn) · Mới thêm · Tên A → Z. Lựa chọn được nhớ trên máy.
- Lọc theo tag: màn hình rộng (từ 1280px) có khung **Môn học** bên phải, kèm số việc của từng môn. Hẹp hơn thì là hàng tag ở đầu danh sách; máy tính: ít tag thì nằm chung hàng với ô sắp xếp, nhiều thì xuống dưới (đa số tên dài thì xếp hai cột); rê chuột vào tag để hiện nút xóa. Điện thoại: một hàng vuốt ngang.
- Lặp lại: hằng ngày / hằng tuần / hằng tháng.
- Tóm tắt hằng ngày chọn được giờ và phút, bấm **Lưu** mới áp dụng; **Gửi thử tóm tắt** để xem ngay.


## Phong độ (giữ chuỗi)

- Các việc lặp mãi, tách khỏi deadline: hằng ngày, chọn thứ, hoặc mỗi N ngày tính từ lần làm gần nhất. Tick mỗi lần làm để nối chuỗi.
- Việc hằng ngày / theo thứ: bỏ một ngày là đếm lại. Việc mỗi N ngày: trễ 1 ngày vẫn giữ chuỗi. Ngày tạm dừng không tính. Tick bù được trong 7 ngày.
- Việc theo số (thay dầu mỗi 2000 km): nhiều việc dùng chung một đồng hồ (`Meters`), nhập số km một lần là mọi việc của xe cập nhật. App đoán ngày tới mốc theo tốc độ đi; tới mốc thì nhắc 3 ngày một lần, 14 ngày chưa ghi số thì nhắc cập nhật. Tính ở `client/src/utils/meters.ts` và `Services/MeterCalculator.cs`.
- Đầu tab **Việc** có chuỗi chung: số ngày liên tiếp làm xong hết mọi việc của ngày. Ngày không có việc nào thì giữ nguyên; việc theo số không tính.
- Nhắc đúng giờ đã chọn vào ngày tới hạn; tối (20:30) vẫn chưa tick thì nhắc thêm một lần. Thông báo có nút **Đã xong**.
- Số trên menu là số việc hôm nay chưa tick, cộng buổi tập hôm nay nếu chưa ghi.
- Tab **Thể dục**: tập mấy nghỉ mấy (hoặc theo thứ), các buổi xoay vòng, mỗi bài ghi mức tạ từng hiệp và điền sẵn theo lần trước. Ngày nghỉ theo lịch cũng cộng chuỗi; xin nghỉ thì giữ chuỗi và cả chu kỳ lùi một ngày. Đổi lịch thì thêm một `WorkoutPhase` mới chứ không sửa lịch cũ, nên ngày đã qua không bị tính lại. Tính ở `client/src/utils/workouts.ts` và `Services/WorkoutCalendar.cs`.
- Chuỗi tính ở `client/src/utils/habits.ts`. Quy tắc "hôm nay có phải làm không" có thêm một bản ở `Services/HabitCalendar.cs` để gửi lời nhắc; đổi thì đổi cả hai.


## Ghi chú theo môn

- Mỗi tag là một môn (tên dài tối đa 100 ký tự), mỗi môn có nhiều note nhỏ. Note không thuộc môn nào nằm ở nhóm **Chung**.
- Màn hình đầu hiện mỗi môn một thẻ trải hết chiều ngang, đọc được luôn 3 note đầu (note ghim đứng trước, mỗi note tối đa 3 dòng). Bấm thẻ để mở môn, bấm link để mở link.
- Trên thẻ có sẵn nút sửa, xóa cho từng note và cho cả môn (đổi tên, đổi màu).
- Đính kèm file vào note (Word, Excel, PowerPoint, PDF, ảnh, txt, csv, zip, rar): nút trong ô soạn, kéo thả vào note, hoặc dán ảnh bằng `Ctrl + V`. Ảnh nặng được thu nhỏ trước khi tải lên.
- Xem ngay trong app: ảnh, PDF (thư viện pdf.js), Word `.docx` (docx-preview), Excel `.xlsx` / `.csv` (tự đọc, ở `client/src/utils/excel/`). File được đọc trên máy người dùng, không gửi qua dịch vụ khác. PowerPoint, `.doc` / `.xls` đời cũ và các loại còn lại thì tải về.
- File lưu trong database, bảng `NoteFiles` (thông tin) và `NoteFileContents` (nội dung). Giới hạn ở `Contracts/NoteFileRules.cs`: 10MB mỗi file, 10 file mỗi note, 100MB mỗi người, 300MB cả app (Neon miễn phí có 0.5GB).
- Bấm vào thẻ note để sửa tại chỗ (`Ctrl + Enter` để lưu). Đổi môn của note bằng nút **Đổi môn**.
- Ô tìm kiếm ở màn hình đầu tìm trong mọi môn, gõ không dấu cũng được.
- Note đã ghim luôn ở trên; phần còn lại xếp theo Mới sửa gần nhất · Tên A → Z · Tự kéo thả.
- Ghi chú viết trong deadline của môn hiện ở cuối trang môn, bấm vào thì mở deadline đó.
- Note đã ghim của môn hiện luôn trong chi tiết các deadline thuộc môn đó.
- Xóa tag không làm mất note: note chuyển sang nhóm Chung. Bảng điểm của môn thì mất theo tag (app hỏi lại trước).
- Note đã xóa nằm trong Thùng rác 30 ngày, khôi phục được về đúng môn cũ (môn đã bị xóa thì về nhóm Chung).


## Bảng điểm của môn

- Mở một môn trong mục Ghi chú, bấm **Tính điểm môn này**. Mỗi cột điểm có tên, phần trăm và điểm hệ 10 (để trống nếu chưa có điểm).
- Nhập điểm muốn đạt, app báo các cột còn lại cần bao nhiêu. Số này làm tròn **lên** 0.1, để thi đúng số đó là chắc chắn đạt.
- Gõ tới đâu tính tới đó, chưa bấm Lưu thì chưa thay đổi gì, nên thử "nếu được 9 thì sao" thoải mái.
- Tổng phần trăm phải đủ 100 mới tính (lệch tối đa 0.1, để ba cột 33.3% vẫn dùng được).
- Phép tính ở `client/src/utils/gradeCalculator.ts`; server chỉ lưu (cột JSON `Grades` trong bảng `Tags`).


## Gõ nhanh và nhận chia sẻ từ app khác

Ô gõ nhanh hiểu: `hôm nay`, `mai`, `mốt`, `thứ 2`–`CN`, `thứ 6 tuần sau`, `25/12`, `ngày 25`, `9h`, `9h30`, `21:00`,
`9 giờ tối`, `tối nay`, `sáng mai`, `gấp` / `!` (ưu tiên cao), `#tên-tag`, `hằng ngày`, `mỗi tuần`, `hằng tháng`, `mỗi thứ 2`, link `https://...`. Gõ không dấu cũng được.

Trên Android, sau khi cài app ra màn hình chính, "Ronaldo" xuất hiện trong bảng Chia sẻ của Zalo, Messenger, Chrome...
Chọn vào là mở form với nội dung đã điền sẵn. iPhone chưa hỗ trợ tính năng này của web app.


## Video góc app

Đặt file vào `client/public/media/` với tên `ronaldo.mp4` (ưu tiên, nhẹ) hoặc `ronaldo.gif`. Nên dưới 3MB. App thử MP4 trước, không có thì dùng GIF, không có cả hai thì ẩn khung.
Thư mục này bị `.gitignore` bỏ qua; muốn file lên bản deploy thì thêm bằng `git add -f client/public/media/<tên file>`.


## Đã làm (MVP) và còn lại

- [x] Đăng nhập Google, đăng xuất, đăng xuất khỏi mọi thiết bị
- [x] Thêm / sửa / xóa deadline, đánh dấu xong, thùng rác (hoàn tác, tự xóa hẳn sau 30 ngày)
- [x] Danh sách Hôm nay / Tuần này / Tất cả, đếm ngược, tô màu theo mức gấp
- [x] Giao diện tối/sáng, responsive điện thoại + máy tính, phím tắt N để thêm
- [x] Cài được như app (PWA), video góc app
- [x] v2: tag/môn học, ưu tiên, checklist, lặp lại tuần/tháng, thông báo đẩy (nhắc theo mốc, nhắc lại sau, tóm tắt buổi sáng),
      đồng bộ tức thì giữa các thiết bị, xem được khi offline
- [x] v3: gõ nhanh một dòng, nhận nội dung từ app khác, chia sẻ deadline (chỉ xem), thống kê kiểu cầu thủ,
      hiệu ứng + tiếng SIUUU
- [x] Ghi chú theo môn: nhiều note nhỏ, tìm kiếm, ghim, kéo thả đổi thứ tự
- [x] Bảng điểm của môn: cần thi bao nhiêu để đạt điểm mong muốn
