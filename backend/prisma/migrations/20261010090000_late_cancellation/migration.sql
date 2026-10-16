-- ===========================================================================
-- BR-48b · Hủy muộn (hủy trong vòng 24 giờ trước giờ hẹn)
--
-- Tham chiếu: docs/02-dac-ta-nghiep-vu.md — BR-48, BR-48b, BR-51, UC-22
--
-- BỐI CẢNH: trước migration này, BR-48 CHẶN mọi lượt hủy khi còn dưới 24 giờ.
-- Quy định đó không bảo vệ được ai: bên có việc gấp vẫn không đến, chỉ là bên
-- còn lại không được báo trước. Nó biến một ca "hủy muộn có thông báo" thành
-- một ca "vắng mặt không thông báo", mà với bên còn lại thì cái sau tệ hơn.
--
-- Cách xử lý mới: cho hủy, nhưng GHI NHẬN riêng. Cột dưới đây là chỗ ghi.
--
-- KHÔNG SỬA FILE NÀY sau khi đã áp dụng. Muốn thay đổi thì tạo migration mới.
-- ===========================================================================

-- Mặc định false, nên mọi buổi đã hủy trước đây đều được coi là hủy sớm. Đúng
-- về mặt dữ liệu: dưới quy định cũ, hủy muộn là việc không thể xảy ra.
ALTER TABLE "mentoring_sessions"
  ADD COLUMN "is_late_cancel" BOOLEAN NOT NULL DEFAULT false;

-- ---------------------------------------------------------------------------
-- BR-51 · Bộ đếm hủy muộn trong 30 ngày gần nhất
--
-- Màn hình quản trị A-02 đếm số lượt hủy muộn của từng người để sinh cảnh báo
-- khi đạt 3 lần. Truy vấn đó lọc theo người hủy + mốc thời gian + cờ hủy muộn,
-- nên index có điều kiện là vừa đủ: nó chỉ chứa các dòng hủy muộn, mà số đó
-- rất nhỏ so với toàn bảng.
--
-- Index có điều kiện (partial index) chưa khai báo được trong Prisma schema,
-- nên phải viết tay ở đây — cùng cách đã làm với các ràng buộc EXCLUDE.
-- ---------------------------------------------------------------------------
CREATE INDEX "idx_sessions_late_cancel_by_user"
  ON "mentoring_sessions" ("cancelled_by_user_id", "cancelled_at")
  WHERE "is_late_cancel";
