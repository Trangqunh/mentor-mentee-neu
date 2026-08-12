-- ===========================================================================
-- Ràng buộc nghiệp vụ không khai báo được trong Prisma schema
--
-- Tham chiếu: docs/03-thiet-ke-du-lieu.md mục 6
--             docs/02-dac-ta-nghiep-vu.md (các mã BR-xx)
--
-- KHÔNG SỬA FILE NÀY sau khi đã áp dụng. Muốn thay đổi thì tạo migration mới.
-- ===========================================================================

-- Cần cho ràng buộc EXCLUDE kết hợp kiểu uuid với tstzrange
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- ---------------------------------------------------------------------------
-- BR-37 · Chống đặt trùng giờ ở tầng database
--
-- Kiểm tra bằng code ở tầng ứng dụng là KHÔNG đủ: hai yêu cầu đồng thời đều
-- thấy khung giờ còn trống rồi cùng ghi. Đẩy việc kiểm tra xuống database thì
-- việc đặt trùng trở thành bất khả thi về mặt cấu trúc.
--
-- Khi bị vi phạm, PostgreSQL trả về mã lỗi 23P01. Backend phải bắt mã này và
-- chuyển thành thông báo dễ hiểu (ngoại lệ E6 và E10 của UC-16).
-- ---------------------------------------------------------------------------

-- Một mentor không thể có hai buổi chồng giờ
ALTER TABLE "mentoring_sessions"
  ADD CONSTRAINT "no_overlap_mentor"
  EXCLUDE USING gist (
    "mentor_id" WITH =,
    tstzrange("start_at", "end_at") WITH &&
  ) WHERE ("status" IN ('PENDING', 'CONFIRMED', 'RESCHEDULE_PROPOSED'));

-- Một mentee cũng không thể có hai buổi chồng giờ, kể cả với hai mentor khác nhau
ALTER TABLE "mentoring_sessions"
  ADD CONSTRAINT "no_overlap_mentee"
  EXCLUDE USING gist (
    "mentee_id" WITH =,
    tstzrange("start_at", "end_at") WITH &&
  ) WHERE ("status" IN ('PENDING', 'CONFIRMED', 'RESCHEDULE_PROPOSED'));

-- ---------------------------------------------------------------------------
-- BR-36 · Hai mentee không giữ chỗ cùng một khung giờ của cùng một mentor
--
-- Không đặt được điều kiện WHERE "expires_at" > now() vì PostgreSQL chỉ nhận
-- biểu thức bất biến trong ràng buộc. Cách xử lý ở tầng ứng dụng: xóa các lượt
-- giữ chỗ đã hết hạn của mentor đó ngay trước khi ghi lượt mới, trong cùng một
-- giao dịch.
-- ---------------------------------------------------------------------------
ALTER TABLE "slot_holds"
  ADD CONSTRAINT "no_overlap_hold"
  EXCLUDE USING gist (
    "mentor_id" WITH =,
    tstzrange("start_at", "end_at") WITH &&
  );

-- ---------------------------------------------------------------------------
-- Ràng buộc miền giá trị
-- ---------------------------------------------------------------------------

-- BR-59 · Số sao là số nguyên từ 1 đến 5
ALTER TABLE "reviews"
  ADD CONSTRAINT "rating_range" CHECK ("rating" BETWEEN 1 AND 5);

-- BR-25 · Mentor chọn đúng một thời lượng trong 30 / 45 / 60 phút
ALTER TABLE "mentor_profiles"
  ADD CONSTRAINT "valid_session_duration"
  CHECK ("session_duration_minutes" IN (30, 45, 60));

-- BR-24 · Khung giờ rảnh: thứ trong tuần 0..6, số phút hợp lệ và có thứ tự
ALTER TABLE "availability_rules"
  ADD CONSTRAINT "valid_weekday" CHECK ("weekday" BETWEEN 0 AND 6);

ALTER TABLE "availability_rules"
  ADD CONSTRAINT "valid_minute_range" CHECK (
    "start_minute" >= 0
    AND "end_minute" <= 1440
    AND "start_minute" < "end_minute"
  );

-- BR-30 · Ngoại lệ nghỉ: ngày bắt đầu không sau ngày kết thúc
ALTER TABLE "availability_exceptions"
  ADD CONSTRAINT "valid_exception_range" CHECK ("start_date" <= "end_date");

-- Buổi hẹn: giờ bắt đầu phải trước giờ kết thúc
ALTER TABLE "mentoring_sessions"
  ADD CONSTRAINT "valid_session_range" CHECK ("start_at" < "end_at");

-- BR-32b · Thời lượng lưu trên buổi hẹn phải là một trong ba mức cho phép
ALTER TABLE "mentoring_sessions"
  ADD CONSTRAINT "valid_session_duration_minutes"
  CHECK ("duration_minutes" IN (30, 45, 60));

-- Lượt giữ chỗ: giờ bắt đầu phải trước giờ kết thúc
ALTER TABLE "slot_holds"
  ADD CONSTRAINT "valid_hold_range" CHECK ("start_at" < "end_at");

-- BR-15 · Kinh nghiệm: ngày bắt đầu không sau ngày kết thúc.
-- end_date để trống nghĩa là đang làm hoặc đang học.
ALTER TABLE "mentor_experiences"
  ADD CONSTRAINT "valid_experience_range"
  CHECK ("end_date" IS NULL OR "start_date" <= "end_date");

-- ---------------------------------------------------------------------------
-- BR-64 · Mỗi người dùng chỉ có một đơn đăng ký Mentor đang chờ xét
-- ---------------------------------------------------------------------------
CREATE UNIQUE INDEX "one_pending_application_per_user"
  ON "mentor_applications" ("user_id")
  WHERE "status" = 'PENDING';

-- ---------------------------------------------------------------------------
-- BR-01 · Email so sánh không phân biệt chữ hoa/thường
--
-- Tầng ứng dụng luôn chuẩn hóa email về chữ thường trước khi ghi. Index này là
-- lớp bảo vệ thứ hai, chặn trường hợp lọt qua tầng ứng dụng.
-- ---------------------------------------------------------------------------
CREATE UNIQUE INDEX "users_email_lower_key" ON "users" (LOWER("email"));

-- ---------------------------------------------------------------------------
-- Index phục vụ các công việc tự động theo giờ (mục 9 của 02-dac-ta-nghiep-vu.md)
-- ---------------------------------------------------------------------------

-- J-02 · Tìm buổi PENDING cần cho hết hạn
CREATE INDEX "idx_sessions_pending_created"
  ON "mentoring_sessions" ("created_at")
  WHERE "status" = 'PENDING';

-- J-03 · Tìm đề xuất giờ khác đã quá hạn phản hồi
CREATE INDEX "idx_sessions_proposal_expiry"
  ON "mentoring_sessions" ("proposal_expires_at")
  WHERE "status" = 'RESCHEDULE_PROPOSED';

-- J-04 · Tìm buổi CONFIRMED cần tự động chuyển sang COMPLETED
CREATE INDEX "idx_sessions_confirmed_end"
  ON "mentoring_sessions" ("end_at")
  WHERE "status" = 'CONFIRMED';
