-- ===========================================================================
-- BR-26 · Thời gian nghỉ giữa hai buổi liền nhau
--
-- Tham chiếu: docs/02-dac-ta-nghiep-vu.md — BR-26, BR-27, UC-14
--
-- BỐI CẢNH: trước migration này, BR-26 ghi "không có thời gian nghỉ tự động
-- giữa hai buổi" và Mentor muốn nghỉ thì phải tự khai các khung giờ rời nhau.
-- Cách đó vẫn làm được, nhưng tốn công: muốn ba buổi 60 phút cách nhau 15 phút
-- thì phải khai ba khung riêng thay vì một khung dài.
--
-- Nay thêm một tham số để hệ thống tự chèn khoảng nghỉ.
--
-- VÌ SAO LÀ TÙY CHỌN, MẶC ĐỊNH 0, CHỨ KHÔNG ÁP CỨNG TOÀN HỆ THỐNG:
--
--   1. Nhu cầu hai hình thức khác nhau rõ rệt. Giảng viên gặp sinh viên tại
--      trường cần thời gian di chuyển giữa hai người; Mentor online liên tục
--      có thể không cần phút nào.
--   2. Áp cứng sẽ GIẢM số buổi của cả những Mentor không muốn nghỉ. Một khung
--      19:00–22:00 với buổi 60 phút đang cho 3 buổi sẽ tụt còn 2.
--   3. Mặc định 0 nghĩa là dữ liệu hiện có không đổi hành vi. Không Mentor nào
--      thức dậy thấy lịch của mình tự ngắn đi.
--
-- TRẦN 30 PHÚT là có chủ đích: cần nghỉ dài hơn thế thì đó không còn là khoảng
-- đệm giữa hai buổi nữa, mà là hai khoảng rảnh riêng biệt — khai thành hai
-- khung giờ rời nhau sẽ diễn đạt đúng ý hơn.
--
-- KHÔNG SỬA FILE NÀY sau khi đã áp dụng. Muốn thay đổi thì tạo migration mới.
-- ===========================================================================

ALTER TABLE "mentor_profiles"
  ADD COLUMN "buffer_minutes" INTEGER NOT NULL DEFAULT 0;

-- Bội số của 5 phút, trong khoảng 0–30. Cùng cách làm như BR-25: nêu quy tắc
-- thay vì liệt kê danh sách, nên nới được phạm vi mà vẫn khai được thành CHECK.
ALTER TABLE "mentor_profiles"
  ADD CONSTRAINT "valid_buffer_minutes"
  CHECK (
    "buffer_minutes" BETWEEN 0 AND 30
    AND "buffer_minutes" % 5 = 0
  );

-- ---------------------------------------------------------------------------
-- KHÔNG có ràng buộc nào thêm trên "mentoring_sessions".
--
-- Khoảng nghỉ chỉ ảnh hưởng tới việc hệ thống SINH RA các mốc giờ trống, không
-- ảnh hưởng tới bản thân buổi hẹn: buổi vẫn dài đúng `duration_minutes` và vẫn
-- lưu `start_at` / `end_at` của riêng nó. Nhờ vậy:
--
--   - Ràng buộc chống trùng giờ `no_overlap_mentor` không cần đổi. Hai buổi
--     cách nhau 15 phút vốn đã không chồng lấn.
--   - Mentor đổi khoảng nghỉ thì các buổi ĐÃ ĐẶT giữ nguyên giờ, cùng nguyên
--     tắc với việc đổi thời lượng (BR-32b).
-- ---------------------------------------------------------------------------
