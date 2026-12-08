# NEU Mentor — Website kết nối Mentor – Mentee

**Tên đề tài:** Xây dựng Website kết nối Mentor – Mentee dành cho sinh viên Đại học Kinh tế Quốc dân.

## 1. Giới thiệu dự án

NEU Mentor là hệ thống web hỗ trợ kết nối 1-1 giữa Mentee và Mentor trong môi trường Đại học Kinh tế Quốc dân.

Hệ thống cho phép người dùng tìm kiếm Mentor theo lĩnh vực, kỹ năng, chuyên ngành, loại Mentor và mức đánh giá; xem hồ sơ; đặt lịch mentoring; quản lý buổi hẹn và đánh giá sau buổi mentoring. Người dùng cũng có thể gửi đơn đăng ký trở thành Mentor.

Hệ thống hỗ trợ hai hình thức mentoring: trực tuyến và gặp trực tiếp tại trường. Mỗi tài khoản có thể đồng thời đảm nhận vai trò Mentee và Mentor.

Hệ thống có ba vai trò chính:

- **Mentee:** Tìm kiếm Mentor, đặt lịch, quản lý buổi hẹn, đánh giá và quản lý hồ sơ cá nhân.
- **Mentor:** Quản lý hồ sơ, thiết lập lịch rảnh, cấu hình nhận lịch và phản hồi yêu cầu mentoring.
- **Admin:** Quản lý tài khoản, Mentor, đơn đăng ký, đánh giá, buổi mentoring và danh mục hệ thống.

Đây là nền tảng phi lợi nhuận, không tích hợp thanh toán hoặc ví điện tử.

## 2. Chức năng chính

### Tài khoản và hồ sơ
- Đăng ký, đăng nhập, đăng xuất.
- Xác thực email và đặt lại mật khẩu.
- Quản lý hồ sơ Mentee và Mentor.
- Tải ảnh đại diện.
- Xác thực và phân quyền người dùng.

### Tìm kiếm Mentor
- Tìm kiếm theo tên, công ty và tiêu đề nghề nghiệp.
- Lọc theo lĩnh vực, kỹ năng, chuyên ngành, loại Mentor, kinh nghiệm và điểm đánh giá.
- Xem thông tin hồ sơ, đánh giá và lịch sử mentoring.

### Quản lý lịch và đặt lịch mentoring
- Mentor thiết lập khung giờ rảnh theo tuần và các ngoại lệ nghỉ.
- Cấu hình thời lượng buổi mentoring, khoảng nghỉ và hình thức nhận lịch.
- Mentee lựa chọn chủ đề, thời gian và hình thức mentoring.
- Giữ slot trong 10 phút trong quá trình đặt lịch.
- Mentor xác nhận hoặc từ chối yêu cầu.
- Hỗ trợ hủy lịch, hoàn thành buổi mentoring và ghi nhận Mentee vắng mặt.

### Đánh giá và đăng ký Mentor
- Mentee đánh giá Mentor sau buổi mentoring hoàn thành.
- Mỗi buổi mentoring chỉ được đánh giá một lần.
- Mentee gửi đơn đăng ký trở thành Mentor.
- Admin duyệt hoặc từ chối đơn đăng ký kèm lý do.

### Quản trị hệ thống
- Quản lý tài khoản và trạng thái người dùng.
- Quản lý trạng thái Mentor.
- Duyệt đơn đăng ký Mentor.
- Quản lý đánh giá và buổi mentoring.
- Quản lý lĩnh vực, kỹ năng và chuyên ngành.
- Theo dõi các yêu cầu đang chờ xử lý.

### Thông báo
- Thông báo trong ứng dụng.
- Email xác thực tài khoản và đặt lại mật khẩu.

## 3. Công nghệ sử dụng

| Thành phần | Công nghệ |
|---|---|
| Frontend | Next.js 16, React 19, TypeScript |
| Giao diện | Tailwind CSS 4 |
| Backend | NestJS 11, TypeScript |
| Database | PostgreSQL (Neon) |
| ORM | Prisma 7 |
| Xác thực | JWT Access Token, Refresh Token |
| Băm mật khẩu | Argon2 |
| API Documentation | Swagger |
| Công việc định kỳ | NestJS Schedule |

## 4. Kiến trúc hệ thống

Hệ thống được xây dựng theo mô hình Client – Server, tách biệt Frontend và Backend thông qua REST API.

```text
                 Người dùng
                     |
                     v
              Frontend Next.js
                 (Port 3000)
                     |
                 REST API
                     |
                     v
               Backend NestJS
                 (Port 3001)
                     |
                 Prisma ORM
                     |
                     v
             PostgreSQL (Neon)
```

- **Frontend:** Hiển thị giao diện, quản lý trạng thái phiên đăng nhập và gọi API thông qua lớp API Client dùng chung.
- **Backend:** Xử lý nghiệp vụ, xác thực, phân quyền, kiểm tra dữ liệu và cung cấp REST API.
- **Database:** Lưu trữ tài khoản, hồ sơ, lịch rảnh, buổi mentoring, đánh giá và dữ liệu liên quan.

## 5. Cấu trúc thư mục

```text
NEU-Mentor/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma
│   │   ├── migrations/
│   │   └── seed.ts
│   ├── scripts/
│   └── src/
│       ├── auth/
│       ├── profiles/
│       ├── catalog/
│       ├── mentors/
│       ├── availability/
│       ├── sessions/
│       ├── reviews/
│       ├── applications/
│       ├── admin/
│       ├── notifications/
│       ├── avatar/
│       └── jobs/
│
└── frontend/
    ├── public/
    └── src/
        ├── app/
        ├── components/
        ├── features/
        └── lib/
```

## 6. Yêu cầu môi trường

- Node.js 20.9 trở lên.
- npm.
- Tài khoản PostgreSQL trên Neon hoặc một PostgreSQL database tương thích.

## 7. Hướng dẫn cài đặt và chạy dự án

### 7.1. Cấu hình Backend

Mở terminal tại thư mục gốc dự án:

```powershell
cd backend
npm install
Copy-Item .env.example .env
```

Cấu hình các biến môi trường trong file `backend/.env`:

```env
DATABASE_URL=
DIRECT_URL=
FRONTEND_URL=http://localhost:3000
JWT_ACCESS_SECRET=
JWT_REFRESH_SECRET=
SEED_ADMIN_EMAIL=
SEED_ADMIN_PASSWORD=
```

Trong đó:
- `DATABASE_URL`: Chuỗi kết nối database dành cho ứng dụng.
- `DIRECT_URL`: Chuỗi kết nối trực tiếp database dành cho migration.
- `FRONTEND_URL`: Địa chỉ Frontend.
- `JWT_ACCESS_SECRET`: Khóa bí mật dùng để ký Access Token.
- `JWT_REFRESH_SECRET`: Khóa bí mật dùng để ký Refresh Token.
- `SEED_ADMIN_EMAIL` và `SEED_ADMIN_PASSWORD`: Thông tin cấu hình tài khoản quản trị khi tạo dữ liệu mẫu.

Có thể tạo JWT secret bằng lệnh:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Triển khai database và nạp dữ liệu mẫu:

```powershell
npm run db:deploy
npm run db:seed
```

Khởi chạy Backend:

```powershell
npm run start:dev
```

Các địa chỉ mặc định:

| Thành phần | Địa chỉ |
|---|---|
| API | http://localhost:3001/api |
| Swagger | http://localhost:3001/api/docs |
| Health Check | http://localhost:3001/api/health |

### 7.2. Cấu hình Frontend

Mở terminal thứ hai tại thư mục gốc dự án:

```powershell
cd frontend
npm install
Copy-Item .env.example .env.local
```

Cấu hình `frontend/.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:3001/api
```

Khởi chạy Frontend:

```powershell
npm run dev
```

Truy cập hệ thống tại:

```text
http://localhost:3000
```

**Lưu ý:** Backend cần được khởi chạy để Frontend có thể gọi API. Sau khi thay đổi biến môi trường, cần khởi động lại ứng dụng tương ứng.

## 8. Các điểm kỹ thuật nổi bật

### Xác thực và phân quyền
- Sử dụng JWT Access Token và Refresh Token.
- Refresh Token được lưu trong cookie HTTP-only.
- Backend triển khai Guard để kiểm tra xác thực và vai trò người dùng.
- Phân quyền được kiểm tra tại Backend, không phụ thuộc vào cơ chế chặn giao diện Frontend.

### Kiểm soát đặt lịch trùng
Sử dụng ràng buộc `EXCLUDE USING gist` của PostgreSQL để ngăn các buổi mentoring bị chồng lấn thời gian đối với cùng Mentor hoặc Mentee.

### Tính toán lịch trống động
Không lưu sẵn từng slot trong database. Backend tính toán lịch trống dựa trên khung giờ rảnh định kỳ, ngoại lệ nghỉ và thời lượng buổi mentoring.

### Cơ chế giữ slot
Khi Mentee lựa chọn thời gian đặt lịch, hệ thống giữ slot trong 10 phút để hoàn tất thông tin đặt hẹn. Slot được giải phóng khi hết thời gian giữ.

### Xử lý múi giờ
Database lưu thời gian theo UTC bằng kiểu `timestamptz`; giao diện hiển thị theo múi giờ `Asia/Ho_Chi_Minh`.

### Công việc định kỳ
Sử dụng NestJS Schedule để xử lý các nghiệp vụ cần kiểm tra trạng thái buổi mentoring theo thời gian.

### Tài liệu API
Tích hợp Swagger để mô tả các API, tham số đầu vào và dữ liệu phản hồi. Tài liệu được truy cập tại:

```text
http://localhost:3001/api/docs
```

## 9. Một số lệnh thường dùng

### Backend

| Lệnh | Chức năng |
|---|---|
| `npm run start:dev` | Chạy môi trường phát triển |
| `npm run build` | Build Backend |
| `npm run start:prod` | Chạy môi trường production |
| `npm test` | Chạy kiểm thử |
| `npm run db:deploy` | Triển khai migration |
| `npm run db:status` | Kiểm tra trạng thái migration |
| `npm run db:seed` | Nạp dữ liệu mẫu |
| `npm run db:studio` | Mở Prisma Studio |

### Frontend

| Lệnh | Chức năng |
|---|---|
| `npm run dev` | Chạy môi trường phát triển |
| `npm run build` | Build Frontend |
| `npm start` | Chạy ứng dụng |
| `npm run lint` | Kiểm tra mã nguồn |
