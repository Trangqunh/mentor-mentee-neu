-- ===========================================================================
-- BR-25 · Nới thời lượng buổi: từ ba mức cố định sang một quy tắc
--
-- Tham chiếu: docs/02-dac-ta-nghiep-vu.md — BR-25, UC-14
--
-- BỐI CẢNH: trước migration này, thời lượng buổi chỉ được là 30, 45 hoặc 60
-- phút. Ba con số đó là lựa chọn ban đầu của đề tài, không xuất phát từ một
-- ràng buộc nghiệp vụ nào, mà lại chặn những nhu cầu hợp lý — buổi 90 phút để
-- review CV kỹ, hay 120 phút cho một phiên luyện phỏng vấn đầy đủ.
--
-- Cách làm mới: thay DANH SÁCH bằng QUY TẮC. Bội số của 15 phút, trong khoảng
-- 30–120. Nhờ vậy phạm vi rộng hơn nhiều nhưng vẫn giữ được hai thứ quan trọng:
-- các mức vẫn rời rạc nên giao diện hiện được thành danh sách chọn, và điều
-- kiện vẫn khai được thành một ràng buộc CHECK ở tầng database.
--
-- Giới hạn trên 120 phút là có chủ đích: buổi dài hơn hai tiếng thì nên tách
-- thành hai buổi, cho cả hai bên cơ hội dừng lại.
--
-- AN TOÀN VỚI DỮ LIỆU ĐANG CÓ: 30, 45 và 60 đều là bội số của 15 và đều nằm
-- trong khoảng 30–120, nên mọi dòng hiện tại đều thỏa ràng buộc mới. Không cần
-- bước chuyển đổi dữ liệu nào.
--
-- KHÔNG SỬA FILE NÀY sau khi đã áp dụng. Muốn thay đổi thì tạo migration mới.
-- ===========================================================================

-- --------------------------------------------------------------------------
-- Cấu hình của Mentor
-- --------------------------------------------------------------------------
ALTER TABLE "mentor_profiles"
  DROP CONSTRAINT "valid_session_duration";

ALTER TABLE "mentor_profiles"
  ADD CONSTRAINT "valid_session_duration"
  CHECK (
    "session_duration_minutes" BETWEEN 30 AND 120
    AND "session_duration_minutes" % 15 = 0
  );

-- --------------------------------------------------------------------------
-- Thời lượng lưu trên từng buổi hẹn
--
-- Buổi hẹn lưu thời lượng riêng chứ không tham chiếu cấu hình hiện tại của
-- Mentor (BR-32b), nên ràng buộc phải được nới ở cả hai bảng. Thiếu bảng này
-- thì Mentor đặt được thời lượng 90 phút nhưng Mentee không đặt lịch nổi.
-- --------------------------------------------------------------------------
ALTER TABLE "mentoring_sessions"
  DROP CONSTRAINT "valid_session_duration_minutes";

ALTER TABLE "mentoring_sessions"
  ADD CONSTRAINT "valid_session_duration_minutes"
  CHECK (
    "duration_minutes" BETWEEN 30 AND 120
    AND "duration_minutes" % 15 = 0
  );
