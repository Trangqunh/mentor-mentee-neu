-- ===========================================================================
-- Xóa hẳn tàn dư của "Đề xuất giờ khác" (UC-19, UC-20, BR-46, N-04, J-03)
--
-- Tham chiếu: docs/02-dac-ta-nghiep-vu.md mục 5.1 và nhật ký thay đổi bản 1.6
--             docs/03-thiet-ke-du-lieu.md mục 6
--
-- BỐI CẢNH: nghiệp vụ này bị cắt từ bản 1.6 (16/08). Khi đó phần cấu trúc dữ
-- liệu được giữ nguyên với lý do ghi trong tài liệu: "giá trị vẫn giữ trong enum
-- để không phải viết migration chỉ để xóa nó". Quyết định đó hợp lý ở thời điểm
-- ấy, nhưng để lại ba thứ sai lệch:
--
--   1. `SessionStatus` có 8 giá trị trong khi vòng đời buổi mentoring chỉ có 7.
--      Sơ đồ quan hệ thực thể sinh từ schema sẽ hiện ra giá trị thứ tám mà
--      không có đường chuyển trạng thái nào dẫn tới.
--   2. Bốn cột `proposal_*` chưa từng được ghi giá trị nào kể từ bản 1.6 — chúng
--      là cột chỉ đọc NULL, và người đọc schema không có cách nào biết điều đó.
--   3. Index `idx_sessions_proposal_expiry` phục vụ công việc định kỳ J-03 cũng
--      đã cắt. Nó không bao giờ được truy vấn nhưng vẫn phải cập nhật mỗi lần
--      ghi vào bảng.
--
-- AN TOÀN: migration mở đầu bằng phép kiểm chặn. Không có đường nào sinh ra giá
-- trị `RESCHEDULE_PROPOSED` nên hai bảng phải trống sạch giá trị này; nếu không
-- thì dữ liệu có điều bất thường và việc xóa phải dừng lại để xem xét, thay vì
-- âm thầm đổi trạng thái của một buổi hẹn thật.
--
-- KHÔNG SỬA FILE NÀY sau khi đã áp dụng. Muốn thay đổi thì tạo migration mới.
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- 0 · Chặn trước: dừng hẳn nếu còn bản ghi mang giá trị sắp xóa
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  session_count BIGINT;
  notification_count BIGINT;
BEGIN
  SELECT count(*) INTO session_count
    FROM "mentoring_sessions"
    WHERE "status" = 'RESCHEDULE_PROPOSED';

  SELECT count(*) INTO notification_count
    FROM "notifications"
    WHERE "type" = 'RESCHEDULE_PROPOSED';

  IF session_count > 0 OR notification_count > 0 THEN
    RAISE EXCEPTION
      'Khong the xoa RESCHEDULE_PROPOSED: con % buoi hen va % thong bao dang '
      'mang gia tri nay. Nghiep vu "de xuat gio khac" da cat tu ban 1.6 nen '
      'khong duong nao sinh ra chung — hay kiem tra du lieu truoc khi chay lai.',
      session_count, notification_count;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 1 · Bỏ các đối tượng phụ thuộc vào cột `status`
--
-- Phải bỏ trước khi đổi kiểu của cột. Hai ràng buộc EXCLUDE và hai index có
-- điều kiện đều nhắc tới giá trị enum trong mệnh đề WHERE, nên chúng giữ tham
-- chiếu tới kiểu cũ. Bỏ rồi tạo lại thì kết quả xác định, không phụ thuộc vào
-- việc PostgreSQL có tự dựng lại được hay không.
-- ---------------------------------------------------------------------------

-- BR-37 · Chống đặt trùng giờ. Sẽ được tạo lại ở bước 4 với danh sách trạng
-- thái đã bớt một giá trị.
ALTER TABLE "mentoring_sessions" DROP CONSTRAINT "no_overlap_mentor";
ALTER TABLE "mentoring_sessions" DROP CONSTRAINT "no_overlap_mentee";

-- J-02 và J-04 · Tạo lại nguyên trạng ở bước 4.
DROP INDEX "idx_sessions_pending_created";
DROP INDEX "idx_sessions_confirmed_end";

-- J-03 · ĐÃ CẮT. KHÔNG tạo lại.
DROP INDEX "idx_sessions_proposal_expiry";

-- ---------------------------------------------------------------------------
-- 2 · Bỏ bốn cột của nghiệp vụ đã cắt
--
-- Toàn bộ đang là NULL ở mọi dòng, nên không có dữ liệu nào bị mất.
-- ---------------------------------------------------------------------------
ALTER TABLE "mentoring_sessions"
  DROP COLUMN "proposed_start_at",
  DROP COLUMN "proposed_end_at",
  DROP COLUMN "proposal_expires_at",
  DROP COLUMN "proposal_note";

-- ---------------------------------------------------------------------------
-- 3 · Dựng lại kiểu enum không còn RESCHEDULE_PROPOSED
--
-- PostgreSQL không có lệnh xóa một giá trị khỏi kiểu enum, nên cách duy nhất là
-- đổi tên kiểu cũ, tạo kiểu mới, chuyển cột sang kiểu mới rồi bỏ kiểu cũ. Giá
-- trị mặc định phải bỏ trước khi đổi kiểu và đặt lại sau, vì nó cũng mang tham
-- chiếu tới kiểu cũ.
-- ---------------------------------------------------------------------------
ALTER TABLE "mentoring_sessions" ALTER COLUMN "status" DROP DEFAULT;

ALTER TYPE "SessionStatus" RENAME TO "SessionStatus_old";

CREATE TYPE "SessionStatus" AS ENUM (
  'PENDING',
  'CONFIRMED',
  'COMPLETED',
  'CANCELLED',
  'REJECTED',
  'EXPIRED',
  'NO_SHOW'
);

ALTER TABLE "mentoring_sessions"
  ALTER COLUMN "status" TYPE "SessionStatus"
  USING ("status"::text::"SessionStatus");

ALTER TABLE "mentoring_sessions" ALTER COLUMN "status" SET DEFAULT 'PENDING';

DROP TYPE "SessionStatus_old";

-- Cùng cách làm với ma trận thông báo: N-04 đã cắt nên giá trị tương ứng không
-- còn lý do tồn tại. Cột `notifications.type` không có giá trị mặc định và
-- không có index nào đặt điều kiện trên nó, nên việc đổi kiểu gọn hơn.
ALTER TYPE "NotificationType" RENAME TO "NotificationType_old";

CREATE TYPE "NotificationType" AS ENUM (
  'NEW_REQUEST',
  'REQUEST_CONFIRMED',
  'REQUEST_REJECTED',
  'SESSION_CANCELLED',
  'SESSION_COMPLETED',
  'APPLICATION_REVIEWED'
);

ALTER TABLE "notifications"
  ALTER COLUMN "type" TYPE "NotificationType"
  USING ("type"::text::"NotificationType");

DROP TYPE "NotificationType_old";

-- ---------------------------------------------------------------------------
-- 4 · Tạo lại các đối tượng đã bỏ ở bước 1
--
-- Hai ràng buộc EXCLUDE giữ nguyên ý nghĩa của BR-37; chỉ danh sách trạng thái
-- "đang chiếm giờ" bớt đi một giá trị không còn tồn tại. Hai trạng thái còn lại
-- đúng bằng những gì tầng ứng dụng coi là chiếm giờ (xem `slot.service.ts`).
-- ---------------------------------------------------------------------------

-- BR-37 · Một mentor không thể có hai buổi chồng giờ
ALTER TABLE "mentoring_sessions"
  ADD CONSTRAINT "no_overlap_mentor"
  EXCLUDE USING gist (
    "mentor_id" WITH =,
    tstzrange("start_at", "end_at") WITH &&
  ) WHERE ("status" IN ('PENDING', 'CONFIRMED'));

-- BR-37 · Một mentee cũng không thể có hai buổi chồng giờ, kể cả với hai mentor
-- khác nhau
ALTER TABLE "mentoring_sessions"
  ADD CONSTRAINT "no_overlap_mentee"
  EXCLUDE USING gist (
    "mentee_id" WITH =,
    tstzrange("start_at", "end_at") WITH &&
  ) WHERE ("status" IN ('PENDING', 'CONFIRMED'));

-- J-02 · Tìm buổi PENDING cần cho hết hạn
CREATE INDEX "idx_sessions_pending_created"
  ON "mentoring_sessions" ("created_at")
  WHERE "status" = 'PENDING';

-- J-04 · Tìm buổi CONFIRMED cần tự động chuyển sang COMPLETED
CREATE INDEX "idx_sessions_confirmed_end"
  ON "mentoring_sessions" ("end_at")
  WHERE "status" = 'CONFIRMED';
