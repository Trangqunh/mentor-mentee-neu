/**
 * Các quy tắc về đánh giá (BR-57 … BR-62).
 *
 * Tách riêng vì ba nơi cần dùng: module đánh giá khi ghi, module tìm kiếm Mentor
 * khi công bố điểm, và khu vực quản trị khi ẩn hoặc hiện lại đánh giá (M-15).
 */

/** BR-59 · Số sao là số nguyên từ 1 đến 5 */
export const RATING_MIN = 1;
export const RATING_MAX = 5;

/** BR-59 · Nhận xét không bắt buộc, tối đa 1000 ký tự */
export const COMMENT_MAX = 1000;

/** BR-60 · Sửa được đánh giá trong 24 giờ kể từ khi gửi */
export const REVIEW_EDIT_HOURS = 24;

/**
 * BR-23 · Dưới 3 đánh giá thì KHÔNG công bố điểm trung bình.
 *
 * Ngưỡng này quyết định giá trị của cột `mentor_profiles.rating_avg`: chưa đủ số
 * đánh giá thì cột đó để NULL, nhờ vậy việc sắp xếp và lọc theo điểm ở tầng
 * database tự xếp mentor chưa đủ đánh giá xuống cuối, không cần điều kiện phụ.
 */
export const MIN_REVIEWS_TO_PUBLISH_RATING = 3;

/** BR-60 · Mốc hết quyền sửa đánh giá */
export function reviewEditableUntil(createdAt: Date): Date {
  return new Date(createdAt.getTime() + REVIEW_EDIT_HOURS * 3_600_000);
}

/** Còn trong thời gian sửa được không */
export function canEditReview(editableUntil: Date, now = new Date()): boolean {
  return editableUntil.getTime() > now.getTime();
}
