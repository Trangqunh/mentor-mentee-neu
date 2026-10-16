# Thiết kế cơ sở dữ liệu — Website kết nối Mentor – Mentee cho sinh viên NEU

> Tài liệu này là bản thảo **Chương 3 — Thiết kế hệ thống** (phần dữ liệu) của khóa luận.
> Schema thực thi nằm ở `backend/prisma/schema.prisma`.

**Phiên bản:** 1.1 · **Ngày:** 11/08/2026
**Tham chiếu:** `01-pham-vi-du-an.md` (QĐ-xx) · `02-dac-ta-nghiep-vu.md` (BR-xx, UC-xx)
**Hệ quản trị:** PostgreSQL trên Neon, region Singapore (QĐ-13)

---

## Mục lục

1. [Nguyên tắc thiết kế](#1-nguyên-tắc-thiết-kế)
2. [Tổng quan 22 bảng](#2-tổng-quan-22-bảng)
3. [Sơ đồ quan hệ thực thể](#3-sơ-đồ-quan-hệ-thực-thể)
4. [Bảng đối chiếu Anh – Việt](#4-bảng-đối-chiếu-anh--việt)
5. [Mô tả chi tiết theo nhóm](#5-mô-tả-chi-tiết-theo-nhóm)
6. [Ràng buộc và index viết bằng SQL thủ công](#6-ràng-buộc-và-index-viết-bằng-sql-thủ-công)
7. [Bảy quyết định thiết kế đáng lưu ý](#7-bảy-quyết-định-thiết-kế-đáng-lưu-ý)
8. [Cấu hình Prisma 7 và Neon](#8-cấu-hình-prisma-7-và-neon)
9. [Kết quả kiểm chứng](#9-kết-quả-kiểm-chứng)

---

## 1. Nguyên tắc thiết kế

| # | Nguyên tắc | Áp dụng |
|---|---|---|
| 1 | **Đặt tên tiếng Anh** (QĐ-14) | Bảng: `snake_case` số nhiều. Cột: `snake_case`. Model Prisma: `PascalCase` số ít, thuộc tính `camelCase`, ánh xạ bằng `@map` / `@@map`. Bảng đối chiếu Anh–Việt ở mục 4 |
| 2 | **Khóa chính là UUID** | Không dùng số tự tăng: không để lộ số lượng bản ghi qua URL, và không đoán được id của người khác |
| 3 | **Mọi mốc thời gian là `timestamptz`** (BR-78) | Lưu theo UTC, hiển thị theo `Asia/Ho_Chi_Minh` ở frontend |
| 4 | **Tách hồ sơ khỏi tài khoản** | `users` giữ phần chung; `mentee_profiles` và `mentor_profiles` là hai bảng 1-1 riêng. Nhờ vậy một người vừa là Mentee vừa là Mentor mà không có cột nào bị bỏ trống vô nghĩa |
| 5 | **Danh mục là bảng, không phải chuỗi tự do** (BR-17…BR-19) | `fields`, `skills`, `majors`. Điều kiện để bộ lọc ở M-06 hoạt động được |
| 6 | **Xóa mềm cho nội dung do người dùng tạo** | Đánh giá dùng `is_hidden`; danh mục dùng `is_active`. Không xóa cứng (QĐ-12) |
| 7 | **Lưu vết mọi hành động đổi trạng thái** (BR-74) | Mỗi hành động có 3 cột: *ai làm*, *lúc nào*, *lý do gì*. Đặt trực tiếp trên bảng đích thay vì một bảng nhật ký riêng, để giữ phạm vi MUST gọn |
| 8 | **Phi chuẩn hóa có kiểm soát** | `rating_avg`, `rating_count`, `completed_session_count` là cột tính sẵn. Xem giải thích ở mục 7 |

---

## 2. Tổng quan 22 bảng

| Nhóm | Bảng | Vai trò |
|---|---|---|
| **1 · Tài khoản** | `users` | Tài khoản, thông tin chung, trạng thái |
| | `user_roles` | Vai trò (nhiều-nhiều) — cho phép vừa Mentee vừa Mentor |
| | `auth_tokens` | Token xác thực email và đặt lại mật khẩu |
| | `refresh_tokens` | Refresh token quay vòng |
| **2 · Danh mục** | `fields` | Lĩnh vực mentoring |
| | `skills` | Kỹ năng |
| | `majors` | Chuyên ngành |
| **3 · Hồ sơ** | `mentee_profiles` | Hồ sơ Mentee (1-1 với `users`) |
| | `mentor_profiles` | Hồ sơ Mentor + cấu hình nhận lịch (1-1 với `users`) |
| | `mentor_experiences` | Kinh nghiệm học tập / làm việc / thực tập |
| | `mentor_topics` | "Nội dung tôi có thể hỗ trợ" |
| | `mentor_fields` | Mentor ↔ Lĩnh vực |
| | `mentor_skills` | Mentor ↔ Kỹ năng |
| | `mentee_interests` | Mentee ↔ Lĩnh vực quan tâm |
| | `mentee_skills` | Mentee ↔ Kỹ năng |
| **4 · Đơn mentor** | `mentor_applications` | Đơn đăng ký làm Mentor + bản chụp hồ sơ |
| **5 · Lịch rảnh** | `availability_rules` | Khung giờ rảnh lặp theo tuần |
| | `availability_exceptions` | Ngày nghỉ |
| | `slot_holds` | Giữ chỗ 10 phút |
| **6 · Buổi hẹn** | `mentoring_sessions` | Buổi mentoring — bảng trung tâm của hệ thống |
| **7 · Đánh giá** | `reviews` | Đánh giá mentor sau buổi |
| **8 · Thông báo** | `notifications` | Thông báo in-app |

**Không có bảng `slots`.** Khung giờ trống được tính động (QĐ-04), xem mục 7.

---

## 3. Sơ đồ quan hệ thực thể

```mermaid
erDiagram
    users ||--o{ user_roles : "có vai trò"
    users ||--o| mentee_profiles : "1-1"
    users ||--o| mentor_profiles : "1-1"
    users ||--o{ auth_tokens : ""
    users ||--o{ refresh_tokens : ""
    users ||--o{ mentor_applications : "gửi đơn"
    users ||--o{ notifications : "nhận"

    mentee_profiles }o--o| majors : "chuyên ngành"
    mentee_profiles ||--o{ mentee_interests : ""
    mentee_profiles ||--o{ mentee_skills : ""
    mentee_interests }o--|| fields : ""
    mentee_skills }o--|| skills : ""

    mentor_profiles }o--o| majors : "chuyên ngành"
    mentor_profiles ||--o{ mentor_experiences : ""
    mentor_profiles ||--o{ mentor_topics : ""
    mentor_profiles ||--o{ mentor_fields : ""
    mentor_profiles ||--o{ mentor_skills : ""
    mentor_profiles ||--o{ availability_rules : "khai lịch rảnh"
    mentor_profiles ||--o{ availability_exceptions : "khai ngày nghỉ"
    mentor_fields }o--|| fields : ""
    mentor_skills }o--|| skills : ""
    mentor_topics }o--o| fields : ""

    users ||--o{ slot_holds : "giữ chỗ"
    users ||--o{ mentoring_sessions : "mentor / mentee"
    mentor_topics ||--o{ mentoring_sessions : "chủ đề"
    mentoring_sessions ||--o| reviews : "1-1"
    users ||--o{ reviews : "viết / nhận"
```

Đọc theo hướng nghiệp vụ, hệ thống có **ba trục**:

1. **Trục danh tính** — `users` ở giữa, tỏa ra `user_roles`, `mentee_profiles`, `mentor_profiles`.
2. **Trục năng lực mentor** — `mentor_profiles` tỏa ra kinh nghiệm, chủ đề, lĩnh vực, kỹ năng, lịch rảnh. Đây là dữ liệu mà chức năng tìm kiếm M-06 truy vấn.
3. **Trục giao dịch** — `mentoring_sessions` ở giữa, nối mentor với mentee, dẫn tới `reviews`.

---

## 4. Bảng đối chiếu Anh – Việt

### 4.1 Tên bảng

| Tên trong database | Tên tiếng Việt |
|---|---|
| `users` | Người dùng |
| `user_roles` | Vai trò người dùng |
| `auth_tokens` | Mã xác thực |
| `refresh_tokens` | Mã làm mới phiên |
| `fields` | Lĩnh vực mentoring |
| `skills` | Kỹ năng |
| `majors` | Chuyên ngành |
| `mentee_profiles` | Hồ sơ Mentee |
| `mentor_profiles` | Hồ sơ Mentor |
| `mentor_experiences` | Kinh nghiệm của Mentor |
| `mentor_topics` | Chủ đề Mentor hỗ trợ |
| `mentor_fields` | Lĩnh vực của Mentor |
| `mentor_skills` | Kỹ năng của Mentor |
| `mentee_interests` | Lĩnh vực Mentee quan tâm |
| `mentee_skills` | Kỹ năng của Mentee |
| `mentor_applications` | Đơn đăng ký làm Mentor |
| `availability_rules` | Khung giờ rảnh |
| `availability_exceptions` | Ngày nghỉ của Mentor |
| `slot_holds` | Lượt giữ chỗ |
| `mentoring_sessions` | Buổi mentoring |
| `reviews` | Đánh giá |
| `notifications` | Thông báo |

### 4.2 Cột dùng nhiều

| Cột | Tiếng Việt |
|---|---|
| `id` | Mã định danh |
| `created_at` / `updated_at` | Thời điểm tạo / cập nhật |
| `start_at` / `end_at` | Thời điểm bắt đầu / kết thúc |
| `status` | Trạng thái |
| `email_verified_at` | Thời điểm xác thực email |
| `password_hash` | Mật khẩu đã băm |
| `full_name` | Họ và tên |
| `avatar_url` | Đường dẫn ảnh đại diện. Null nghĩa là chưa có ảnh, giao diện hiện chữ cái đầu của tên (BR-11) |
| `cohort_year` | Khóa |
| `major_id` | Chuyên ngành |
| `bio` | Giới thiệu bản thân |
| `goals` | Mục tiêu mentoring |
| `mentor_type` | Loại mentor |
| `headline` | Tiêu đề nghề nghiệp |
| `years_experience` | Số năm kinh nghiệm |
| `current_position` / `company` | Vị trí hiện tại / Công ty |
| `session_duration_minutes` | Thời lượng buổi (phút) |
| `accepted_mode` | Hình thức nhận |
| `default_meeting_url` | Link họp mặc định |
| `default_location` | Địa điểm mặc định |
| `auto_confirm` | Tự động xác nhận |
| `rating_avg` / `rating_count` | Điểm trung bình / Số đánh giá |
| `completed_session_count` | Số buổi đã hoàn thành |
| `weekday` | Thứ trong tuần |
| `start_minute` / `end_minute` | Phút bắt đầu / kết thúc (tính từ nửa đêm) |
| `expires_at` | Thời điểm hết hiệu lực |
| `topic_text` | Tên chủ đề |
| `goal` | Mục tiêu |
| `support_content` | Nội dung cần hỗ trợ |
| `mentee_message` | Lời nhắn của Mentee |
| `mode` | Hình thức |
| `meeting_url` / `location` | Link họp / Địa điểm |
| `duration_minutes` | Thời lượng (phút) |
| `confirmed_at` | Thời điểm xác nhận |
| `reject_reason` | Lý do từ chối |
| `cancel_reason` | Lý do hủy |
| `cancelled_by_user_id` / `cancelled_by_role` | Người hủy / Vai trò người hủy |
| `is_late_cancel` | Hủy sát giờ (dưới 24 giờ trước giờ hẹn) |
| `completed_at` | Thời điểm hoàn thành |
| `no_show_reason` | Lý do vắng mặt |
| `mentor_private_note` | Ghi chú riêng của Mentor |
| `rating` / `comment` | Số sao / Nhận xét |
| `is_hidden` / `hidden_by_id` / `hidden_reason` | Đã ẩn / Người ẩn / Lý do ẩn |
| `editable_until` | Được sửa đến |
| `profile_snapshot` | Bản chụp hồ sơ |
| `motivation` | Lý do đăng ký |
| `can_reapply_at` | Được nộp lại từ |
| `read_at` | Thời điểm đã đọc |
| `is_active` | Đang sử dụng |
| `sort_order` | Thứ tự sắp xếp |

### 4.3 Giá trị enum

| Enum | Giá trị | Tiếng Việt |
|---|---|---|
| `Role` | MENTEE / MENTOR / ADMIN | Mentee / Mentor / Quản trị viên |
| `UserStatus` | ACTIVE / LOCKED | Hoạt động / Bị khóa |
| `MentorType` | STUDENT / ALUMNI / LECTURER / PROFESSIONAL / ENTERPRISE_PARTNER | Sinh viên / Cựu sinh viên / Giảng viên / Người đi làm / Đối tác doanh nghiệp |
| `MentorStatus` | DRAFT / PENDING / ACTIVE / SUSPENDED / REVOKED | Đang khai hồ sơ / Chờ duyệt / Hoạt động / Tạm ngưng / Đã thu hồi |
| `ExperienceType` | EDUCATION / WORK / INTERNSHIP | Học tập / Làm việc / Thực tập |
| `ApplicationStatus` | PENDING / APPROVED / REJECTED | Chờ xét / Đã duyệt / Đã từ chối |
| `SessionMode` | ONLINE / OFFLINE | Trực tuyến / Gặp tại trường |
| `AcceptedMode` | ONLINE / OFFLINE / BOTH | Chỉ trực tuyến / Chỉ gặp trực tiếp / Cả hai |
| `SessionStatus` | PENDING / CONFIRMED / COMPLETED / CANCELLED / REJECTED / EXPIRED / NO_SHOW | Chờ xác nhận / Đã xác nhận / Đã hoàn thành / Đã hủy / Đã từ chối / Đã hết hạn / Vắng mặt. Đúng 7 trạng thái của máy trạng thái ở mục 5.1 của `02-dac-ta-nghiep-vu.md`. Giá trị thứ tám `RESCHEDULE_PROPOSED` đã bị xóa khỏi enum ở bản 1.18 — xem nhật ký thay đổi |
| `ActorRole` | MENTEE / MENTOR / ADMIN / SYSTEM | Mentee / Mentor / Quản trị viên / Hệ thống |
| `AuthTokenType` | EMAIL_VERIFICATION / PASSWORD_RESET | Xác thực email / Đặt lại mật khẩu |
| `NotificationType` | 6 giá trị | Xem mục 8 của `02-dac-ta-nghiep-vu.md`. Giá trị của N-04 đã xóa cùng bản 1.18 |

---

## 5. Mô tả chi tiết theo nhóm

Danh sách cột đầy đủ kèm kiểu dữ liệu nằm trong `backend/prisma/schema.prisma`, mỗi cột
có chú thích trỏ về mã quy tắc nghiệp vụ tương ứng. Dưới đây là những điểm cần giải thích.

### Nhóm 1 · Tài khoản

`users` chứa 3 nhóm cột ít gặp:

- `failed_login_count`, `login_locked_until` — thực thi BR-05 (sai 5 lần thì chặn 15 phút).
  Đặt trên `users` thay vì tạo bảng `login_attempts` riêng: đủ dùng và bớt một bảng.
- `locked_at`, `locked_by_id`, `locked_reason` — vết khóa tài khoản của Admin (BR-70, BR-74).
- `email` luôn được chuẩn hóa về chữ thường trước khi ghi. Đây là cách thực thi BR-01
  (so sánh không phân biệt hoa/thường) mà không cần đến kiểu `citext` của PostgreSQL.

`auth_tokens` và `refresh_tokens` chỉ lưu **bản băm** của token, không lưu token gốc.
Nếu database bị lộ, kẻ tấn công vẫn không mạo danh được người dùng.

### Nhóm 3 · Hồ sơ

`mentor_profiles` có `status` với **5** giá trị, nhiều hơn 3 giá trị ở mục 5.3 của
`02-dac-ta-nghiep-vu.md`. Lý do: BR-14 buộc người dùng khai xong hồ sơ mentor (kinh nghiệm,
lĩnh vực, kỹ năng, chủ đề) **trước** khi gửi đơn. Nghĩa là bản ghi `mentor_profiles`
phải tồn tại trước khi Admin duyệt. Hai trạng thái thêm vào:

- `DRAFT` — người dùng đang khai hồ sơ, chưa gửi đơn
- `PENDING` — đã gửi đơn, đang chờ Admin xét

Hồ sơ ở `DRAFT` và `PENDING` **không** xuất hiện trong tìm kiếm (BR-20). Khi Admin từ chối
đơn, hồ sơ quay về `DRAFT` để người dùng bổ sung và nộp lại sau 24 giờ — trạng thái
`REJECTED` được ghi ở `mentor_applications`, không ghi ở hồ sơ.

`mentor_profiles` cũng chứa toàn bộ **cấu hình nhận lịch**: thời lượng, hình thức, link họp
mặc định, địa điểm mặc định, công tắc tự động xác nhận. Gộp vào đây thay vì tách bảng riêng
vì quan hệ là 1-1 và luôn được đọc cùng lúc với hồ sơ.

### Nhóm 5 · Lịch rảnh

`availability_rules` lưu giờ dưới dạng **số phút tính từ nửa đêm theo giờ Việt Nam**:

| Giờ | `start_minute` |
|---|---|
| 08:00 | 480 |
| 19:00 | 1140 |
| 21:30 | 1290 |

Không dùng kiểu `time` cũng không dùng `timestamptz` cho khung giờ lặp, vì "19:00 mỗi thứ Ba"
là một quy tắc theo giờ địa phương, không phải một mốc thời gian tuyệt đối. Lưu bằng số
nguyên khiến việc so sánh và kiểm tra chồng lấn trở thành phép tính số học đơn giản; việc
đổi sang UTC chỉ xảy ra một lần, khi ghép quy tắc với một ngày cụ thể để sinh slot.

`weekday` dùng 0 = Chủ nhật … 6 = Thứ bảy, khớp với `Date.getDay()` của JavaScript để
không phải chuyển đổi ở frontend.

### Nhóm 6 · Buổi hẹn

`mentoring_sessions` là bảng lớn nhất vì nó gộp **cả yêu cầu lẫn buổi hẹn**
thành một thực thể, theo quyết định ở mục 5.1 của `02-dac-ta-nghiep-vu.md`. Các cột được
nhóm theo từng chặng của vòng đời: nội dung yêu cầu → thời gian và hình thức → vết xác nhận
→ vết từ chối → vết hết hạn → vết hủy → kết thúc.

Bốn cột `proposal_*` của chặng "đề xuất giờ khác" đã bị xóa ở bản 1.18, cùng lúc với giá trị
enum `RESCHEDULE_PROPOSED`. Chúng chưa từng mang giá trị nào kể từ khi nghiệp vụ này bị cắt
ở bản 1.6.

Phương án thay thế là tách thành `mentoring_requests` và `mentoring_sessions`. Đã cân nhắc
và loại bỏ: hai bảng sẽ có quan hệ 1-1 bắt buộc, mọi truy vấn đều phải `JOIN`, và trạng thái
bị chia đôi khiến việc bảo đảm tính nhất quán khó hơn.

`topic_id` có thể null, còn `topic_text` luôn có giá trị. Khi mentee chọn chủ đề của mentor,
hệ thống lưu cả `topic_id` và **bản sao** tiêu đề vào `topic_text`. Nhờ vậy nếu mentor sau
này sửa hoặc xóa chủ đề, lịch sử buổi hẹn vẫn thể hiện đúng nội dung đã thỏa thuận.

---

## 6. Ràng buộc và index viết bằng SQL thủ công

Prisma không diễn đạt được các ràng buộc dưới đây. Chúng phải được thêm vào file migration
bằng tay sau khi Prisma sinh phần khung. Đây là phần **không được bỏ sót** — mục 6 của
`02-dac-ta-nghiep-vu.md` giải thích vì sao.

```sql
-- Cần cho ràng buộc EXCLUDE trên kiểu uuid kết hợp với tstzrange
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- ---------------------------------------------------------------------------
-- BR-37 · Chống đặt trùng giờ ở tầng database
-- ---------------------------------------------------------------------------

-- Một mentor không thể có hai buổi chồng giờ
ALTER TABLE mentoring_sessions
  ADD CONSTRAINT no_overlap_mentor
  EXCLUDE USING gist (
    mentor_id WITH =,
    tstzrange(start_at, end_at) WITH &&
  ) WHERE (status IN ('PENDING', 'CONFIRMED'));

-- Một mentee cũng không thể có hai buổi chồng giờ
ALTER TABLE mentoring_sessions
  ADD CONSTRAINT no_overlap_mentee
  EXCLUDE USING gist (
    mentee_id WITH =,
    tstzrange(start_at, end_at) WITH &&
  ) WHERE (status IN ('PENDING', 'CONFIRMED'));

-- ---------------------------------------------------------------------------
-- BR-36 · Hai mentee không giữ cùng một khung giờ của cùng một mentor
-- ---------------------------------------------------------------------------
ALTER TABLE slot_holds
  ADD CONSTRAINT no_overlap_hold
  EXCLUDE USING gist (
    mentor_id WITH =,
    tstzrange(start_at, end_at) WITH &&
  );
-- Không đặt điều kiện WHERE expires_at > now() được, vì PostgreSQL chỉ nhận
-- biểu thức bất biến trong ràng buộc. Cách xử lý: xóa các lượt đã hết hạn
-- của mentor đó ngay trước khi ghi lượt mới, trong cùng một giao dịch.

-- ---------------------------------------------------------------------------
-- Ràng buộc CHECK về miền giá trị
-- ---------------------------------------------------------------------------
ALTER TABLE reviews
  ADD CONSTRAINT rating_range CHECK (rating BETWEEN 1 AND 5);            -- BR-59

-- BR-25 · Bội số của 15 phút, trong khoảng 30–120. Quy tắc thay cho danh sách:
-- nới được phạm vi mà vẫn khai được thành một CHECK. Áp cho cả hai bảng, vì
-- buổi hẹn lưu thời lượng riêng chứ không tham chiếu cấu hình mentor (BR-32b).
ALTER TABLE mentor_profiles
  ADD CONSTRAINT valid_session_duration
  CHECK (session_duration_minutes BETWEEN 30 AND 120
         AND session_duration_minutes % 15 = 0);                        -- BR-25

ALTER TABLE mentoring_sessions
  ADD CONSTRAINT valid_session_duration_minutes
  CHECK (duration_minutes BETWEEN 30 AND 120
         AND duration_minutes % 15 = 0);                                -- BR-25

ALTER TABLE availability_rules
  ADD CONSTRAINT valid_weekday CHECK (weekday BETWEEN 0 AND 6),
  ADD CONSTRAINT valid_minutes CHECK (
    start_minute >= 0 AND end_minute <= 1440 AND start_minute < end_minute
  );                                                                     -- BR-24

ALTER TABLE availability_exceptions
  ADD CONSTRAINT valid_date_range CHECK (start_date <= end_date);        -- BR-30

ALTER TABLE mentoring_sessions
  ADD CONSTRAINT valid_time_range CHECK (start_at < end_at);

ALTER TABLE mentor_experiences
  ADD CONSTRAINT valid_experience_dates
  CHECK (end_date IS NULL OR start_date <= end_date);                    -- BR-15

-- ---------------------------------------------------------------------------
-- BR-64 · Mỗi người dùng chỉ có một đơn PENDING tại một thời điểm
-- ---------------------------------------------------------------------------
CREATE UNIQUE INDEX one_pending_application
  ON mentor_applications (user_id)
  WHERE status = 'PENDING';

-- ---------------------------------------------------------------------------
-- BR-51 · Bộ đếm hủy muộn 30 ngày của màn hình quản trị A-02
--
-- Index có điều kiện nên chỉ chứa các dòng hủy muộn — số đó rất nhỏ so với
-- toàn bảng. Truy vấn lọc theo đúng ba yếu tố này: người hủy, mốc thời gian,
-- và cờ hủy muộn.
-- ---------------------------------------------------------------------------
CREATE INDEX idx_sessions_late_cancel_by_user
  ON mentoring_sessions (cancelled_by_user_id, cancelled_at)
  WHERE is_late_cancel;
```

**Cách xử lý khi ràng buộc bị vi phạm.** PostgreSQL trả về mã lỗi `23P01` cho vi phạm
`EXCLUDE` và `23514` cho vi phạm `CHECK`. Backend phải bắt hai mã này và chuyển thành thông
báo dễ hiểu cho người dùng, không để lỗi 500 lọt ra ngoài. Với `no_overlap_mentor` thì thông
báo là "Giờ này vừa có người đặt" (ngoại lệ E6 của UC-16); với `no_overlap_mentee` là
"Bạn đã có lịch hẹn khác vào giờ này" (E10).

---

## 7. Bảy quyết định thiết kế đáng lưu ý

Đây là phần nên viết vào báo cáo, vì mỗi quyết định đều có phương án thay thế đã bị loại bỏ
có lý do.

**1. Không có bảng `slots`.**
Khung giờ trống được tính động từ `availability_rules`, `availability_exceptions`,
`mentoring_sessions` và `slot_holds` (QĐ-04). Phương án sinh sẵn slot vào database bị loại
vì phải có công việc định kỳ sinh slot cho tương lai, và mỗi lần mentor sửa lịch rảnh lại
phải đồng bộ lại toàn bộ slot chưa dùng — trong đó có slot đã bị đặt, dẫn tới xung đột.
Tính động thì không có gì để đồng bộ.

**2. Cột tính sẵn cho điểm đánh giá và số buổi.**
`rating_avg`, `rating_count`, `completed_session_count` vi phạm chuẩn hóa một cách có chủ ý.
Lý do: M-06 cho phép lọc theo điểm đánh giá tối thiểu và sắp xếp theo điểm. Nếu tính bằng
`AVG()` mỗi lần truy vấn thì mọi lượt tìm kiếm đều phải quét bảng `reviews`. Giá phải trả:
mọi thao tác thêm / sửa / ẩn / hiện đánh giá đều phải cập nhật lại các cột này **trong cùng
một giao dịch** (BR-62). Đây là đánh đổi quen thuộc: chấp nhận thêm rủi ro về tính nhất quán
để đổi lấy tốc độ đọc, và kiểm soát rủi ro đó bằng giao dịch.

**3. Bản chụp hồ sơ dạng JSON cho đơn đăng ký mentor.**
`mentor_applications.profile_snapshot` lưu toàn bộ hồ sơ tại thời điểm gửi đơn (BR-66).
Không có nó thì người dùng có thể gửi đơn với hồ sơ đầy đủ, rồi xóa bớt nội dung, và Admin
duyệt một hồ sơ khác với hồ sơ mình đã đọc. JSON phù hợp ở đây vì dữ liệu chỉ để đọc lại,
không cần truy vấn vào bên trong.

**4. Yêu cầu và buổi hẹn là một bảng.**
Xem giải thích ở mục 5, nhóm 6.

**5. Giờ trong khung lặp lưu bằng số nguyên, không phải kiểu thời gian.**
Xem giải thích ở mục 5, nhóm 5.

**6. Lưu vết bằng cột trên bảng đích, không bằng bảng nhật ký.**
BR-74 yêu cầu ghi lại ai làm, lúc nào, vì sao cho mọi hành động đổi trạng thái của Admin.
Mỗi hành động đều có bảng đích rõ ràng (`users`, `mentor_profiles`, `reviews`,
`mentor_applications`, `mentoring_sessions`) nên đặt 3 cột trên bảng đó là đủ, và truy vấn
"ai đã khóa người này" trở nên trực tiếp. Bảng nhật ký tập trung (`audit_logs`) chỉ cần
khi muốn xem dòng thời gian tổng hợp — đó là S-04, thuộc phạm vi SHOULD.

**7. Khóa ngoại của buổi hẹn trỏ tới `users`, không trỏ tới `mentor_profiles`.**
`mentoring_sessions.mentor_id` tham chiếu `users.id`. Nếu trỏ tới `mentor_profiles` thì khi
Admin thu hồi vai trò Mentor và xóa hồ sơ mentor, toàn bộ lịch sử buổi hẹn sẽ bị xóa theo.
Trỏ tới `users` giữ được lịch sử. Cùng lý do cho `slot_holds` và `reviews`.

---

## 8. Cấu hình Prisma 7 và Neon

Prisma 7 có nhiều thay đổi so với các phiên bản trước, cần biết trước khi khởi tạo dự án.
Nguồn: [changelog Prisma ORM v7](https://www.prisma.io/changelog/2025-11-19) và
[hướng dẫn nâng cấp lên v7](https://docs.prisma.io/docs/v6/orm/more/upgrades/to-v7).

| Hạng mục | Prisma 6 | **Prisma 7** |
|---|---|---|
| Generator | `prisma-client-js` | `prisma-client` |
| Nơi sinh code | Tự động vào `node_modules` | **Bắt buộc khai `output`** |
| Kết nối database | Không cần driver adapter | **Bắt buộc driver adapter** với các hệ SQL |
| File cấu hình | `.env` + schema | Thêm `prisma.config.ts` |
| Nạp biến môi trường | Tự động | **Thủ công bằng `dotenv`** |
| Định dạng module | Ngầm định | Ưu tiên ESM; NestJS dùng CommonJS nên khai `moduleFormat = "cjs"` |

*(Nội dung đã được diễn giải lại để tuân thủ điều kiện bản quyền.)*

**Yêu cầu môi trường:** Node.js 20.19 trở lên, TypeScript 5.4 trở lên.
Máy hiện tại có Node 24.16 — đạt yêu cầu.

**Gói cần cài ở backend:**

```
prisma@7            @prisma/client@7
@prisma/adapter-pg  pg          dotenv
```

Chọn `@prisma/adapter-pg` (kết nối TCP thông thường) thay vì `@prisma/adapter-neon`
(kết nối qua WebSocket): backend là tiến trình Node chạy liên tục trên Render, không phải
môi trường edge, nên adapter TCP đơn giản và ổn định hơn.

**Hai chuỗi kết nối của Neon.** Neon cấp hai dạng, dùng cho hai việc khác nhau:

| Biến | Dạng chuỗi | Dùng để |
|---|---|---|
| `DATABASE_URL` | Có `-pooler` trong tên máy chủ | Truy vấn lúc chạy, đi qua PgBouncer |
| `DIRECT_URL` | Không có `-pooler` | Chạy `prisma migrate`, vì migration cần kết nối trực tiếp |

Cả hai đều phải có `sslmode=require`. Với `DATABASE_URL` nên thêm `connection_limit=5`
để không cạn kết nối.

**Nhánh database.** Neon cho tạo nhánh: dùng nhánh `main` cho bản demo và nhánh `dev`
cho lúc phát triển. Nhánh `dev` có thể xóa dữ liệu tùy ý mà không ảnh hưởng bản demo.

### 8.1 Vấn đề IPv6 khi chạy Prisma CLI

**Hiện tượng.** `prisma migrate` báo lỗi `P1001: Can't reach database server`, trong khi
kết nối bằng thư viện `pg` của Node tới **đúng chuỗi kết nối đó** lại thành công.

**Nguyên nhân.** Neon công bố cả bản ghi DNS AAAA (IPv6) lẫn A (IPv4), và trên Windows
`getaddrinfo` trả về địa chỉ IPv6 trước. Nếu mạng đang dùng không có đường IPv6 thật ra
Internet thì:

| Thành phần | Cách chọn địa chỉ | Kết quả |
|---|---|---|
| `pg` của Node | Thử song song IPv4 và IPv6, lấy cái nào thông trước (Happy Eyeballs) | Chạy được qua IPv4 |
| Schema engine của Prisma (binary Rust) | Lấy địa chỉ đầu tiên | Gặp IPv6, treo, báo `P1001` |

**Cách chẩn đoán.** Chạy `npm run db:test` — nếu script này kết nối được mà `npm run db:status`
vẫn báo `P1001` thì gần như chắc chắn là vấn đề IPv6. Kiểm tra thêm:

```powershell
[System.Net.Dns]::GetHostAddresses("<ten-may-chu-neon>")   # có trả về IPv6 trước không
Test-NetConnection ipv6.google.com -Port 443                # mạng có IPv6 thật không
```

**Cách chữa đã áp dụng.** File `backend/scripts/prisma-cli.js` bọc Prisma CLI: trước khi
gọi, nó phân giải tên máy chủ Neon ra địa chỉ IPv4, thay vào `DIRECT_URL`, và thêm tham số
`options=endpoint=<id>` — cách Neon định tuyến cho client không gửi được SNI. Địa chỉ IPv4
được phân giải **mới mỗi lần chạy**, không ghim cố định, nên Neon đổi IP vẫn hoạt động.

Mọi lệnh Prisma cần database phải đi qua wrapper này:

| Lệnh | Thay cho |
|---|---|
| `npm run db:migrate -- --name ten_migration` | `prisma migrate dev` |
| `npm run db:status` | `prisma migrate status` |
| `npm run db:deploy` | `prisma migrate deploy` |
| `npm run db:reset` | `prisma migrate reset` |
| `npm run db:studio` | `prisma studio` |
| `npm run db -- <lệnh bất kỳ>` | `prisma <lệnh bất kỳ>` |
| `npm run db:generate` | `prisma generate` (không cần database, không qua wrapper) |
| `npm run db:test` | Kiểm tra kết nối, in lỗi chi tiết |

**Lưu ý:** chỉ Prisma CLI cần cách chữa này. Lúc ứng dụng chạy, `PrismaClient` dùng driver
adapter `@prisma/adapter-pg`, tức là thư viện `pg`, nên dùng `DATABASE_URL` bình thường
không cần can thiệp gì.

**Cách chữa thay thế** (không dùng, ghi lại để tham khảo): tắt IPv6 trên card mạng bằng
`Disable-NetAdapterBinding -Name "Wi-Fi" -ComponentID ms_tcpip6`. Cách này gọn hơn nhưng
cần quyền admin, thay đổi cấu hình hệ thống, và không đi theo dự án khi đổi máy. Wrapper
nằm trong repo nên chạy được ở bất kỳ máy nào, bất kỳ mạng nào.

---

## 9. Kết quả kiểm chứng

### 9.1 Kết quả trên database thật

Môi trường kiểm chứng: **PostgreSQL 18.4 trên Neon**, region `ap-southeast-1`, ngày 11/08/2026.

| # | Điểm cần kiểm chứng | Kết quả |
|---|---|---|
| 1 | Schema hợp lệ về cú pháp và quan hệ | ✅ `prisma validate` báo hợp lệ; `prisma generate` sinh được Prisma Client 7.9.1 |
| 2 | Prisma 7 có nhận `url` và `directUrl` trong khối `datasource` | ❌ **Không nhận.** Báo lỗi `P1012`. **Đã sửa:** khối `datasource` chỉ còn `provider`; chuỗi kết nối cho migrate khai ở `prisma.config.ts` (dùng `DIRECT_URL`), chuỗi kết nối lúc chạy truyền qua driver adapter (dùng `DATABASE_URL`) |
| 3 | Migration tạo được toàn bộ bảng | ✅ 22 bảng ứng dụng + `_prisma_migrations`, 12 enum |
| 4 | Neon cho phép `CREATE EXTENSION btree_gist` | ✅ **Cho phép**, phiên bản 1.8. Phương án dự phòng không cần dùng |
| 5 | Ràng buộc `EXCLUDE` có hoạt động thật | ✅ Chặn đúng, trả về mã lỗi `23P01` |
| 6 | Prisma giữ nguyên SQL thủ công qua `migrate dev` | ✅ Đặt trong migration riêng `business_constraints`, `migrate dev` áp dụng và không sinh lại |

### 9.2 Kiểm thử hành vi của ràng buộc

Script `backend/scripts/verify-constraints.js` chạy 19 phép thử trong một giao dịch rồi
`ROLLBACK`, không để lại dữ liệu. Toàn bộ đều đúng như thiết kế:

| Phép thử | Mong đợi | Mã lỗi thực tế |
|---|---|---|
| BR-37 · Mentor đã có buổi 12:00–13:00, đặt thêm 12:30–13:30 với mentee khác | Bị chặn | `23P01` ✅ |
| BR-37 · Mentee đã có buổi 12:00–13:00, đặt thêm cùng giờ với **mentor khác** | Bị chặn | `23P01` ✅ |
| BR-26 · Buổi kề sát 13:00–14:00 ngay sau buổi 12:00–13:00 | **Được phép** (database không chặn hai khoảng tiếp giáp) | được phép ✅ |
| BR-26 · Khoảng nghỉ 7 phút (không phải bội số của 5) | Bị chặn | `23514` ✅ |
| BR-26 · Khoảng nghỉ 35 phút (vượt trần 30) | Bị chặn | `23514` ✅ |
| BR-26 · Khoảng nghỉ 15 phút | **Được phép** | được phép ✅ |
| BR-26 · Khoảng nghỉ 0 phút (mặc định) | **Được phép** | được phép ✅ |
| BR-50 · Buổi đã hủy không chặn buổi mới cùng khung giờ | **Được phép** | được phép ✅ |
| BR-59 · Đánh giá 6 sao | Bị chặn | `23514` ✅ |
| BR-25 · Thời lượng 50 phút (không phải bội số của 15) | Bị chặn | `23514` ✅ |
| BR-25 · Thời lượng 150 phút (vượt trần 120) | Bị chặn | `23514` ✅ |
| BR-25 · Thời lượng 90 phút | **Được phép** | được phép ✅ |
| BR-24 · Khung giờ 21:00 → 19:00 (ngược thứ tự) | Bị chặn | `23514` ✅ |
| BR-24 · Thứ trong tuần = 9 | Bị chặn | `23514` ✅ |
| BR-01 · Email trùng, khác chữ hoa/thường | Bị chặn | `23505` ✅ |
| BR-36b · Một mentee giữ 2 slot cùng lúc | Bị chặn | `23505` ✅ |
| BR-36 · Hai mentee giữ cùng khung giờ của một mentor | Bị chặn | `23P01` ✅ |
| BR-64 · Hai đơn đăng ký Mentor cùng chờ xét | Bị chặn | `23505` ✅ |

Các phép thử "được phép" quan trọng không kém các phép thử "bị chặn": chúng chứng minh
ràng buộc **không chặn quá tay**. Nếu điều kiện `WHERE ("status" IN (...))` bị viết sai thì
buổi đã hủy sẽ vẫn chiếm khung giờ vĩnh viễn — lỗi này rất khó phát hiện khi dùng tay.
Tương tự với BR-25: không có ca "90 phút được phép" thì một ràng buộc viết quá chặt vẫn
xanh hết bảng, vì mọi ca còn lại chỉ kiểm hướng "bị chặn".

**Bảng mã lỗi backend phải xử lý:**

| Mã | Nghĩa | Thông báo cho người dùng |
|---|---|---|
| `23P01` | Vi phạm `EXCLUDE` — chồng lấn khung giờ | "Giờ này vừa có người đặt" / "Bạn đã có lịch hẹn khác vào giờ này" |
| `23505` | Vi phạm khóa duy nhất | Tùy ngữ cảnh: email đã tồn tại, đơn đang chờ xét… |
| `23514` | Vi phạm `CHECK` | Lỗi lập trình hoặc dữ liệu vào không hợp lệ — không nên để người dùng thấy |

---

## Nhật ký thay đổi

| Ngày | Phiên bản | Thay đổi |
|---|---|---|
| 11/08/2026 | 1.0 | Bản đầu: 22 bảng, 12 enum, ERD, bảng đối chiếu Anh–Việt, tập ràng buộc SQL thủ công, 7 quyết định thiết kế, ghi chú cấu hình Prisma 7 và Neon. Bổ sung 2 trạng thái `DRAFT` và `PENDING` cho hồ sơ mentor so với mục 5.3 của `02-dac-ta-nghiep-vu.md` |
| 11/08/2026 | 1.1 | Sửa số bảng từ 23 thành **22** (bản 1.0 đếm sai). Thêm mục 8.1 về vấn đề IPv6 khi chạy Prisma CLI trên Neon kèm cách chữa bằng wrapper `scripts/prisma-cli.js` và bảng lệnh `npm run db:*`. Mục 9 viết lại thành **kết quả kiểm chứng thực tế** trên PostgreSQL 18.4: `btree_gist` bật được (1.8), 13 phép thử hành vi của ràng buộc đều đúng, kèm bảng mã lỗi `23P01` / `23505` / `23514` mà backend phải xử lý |
