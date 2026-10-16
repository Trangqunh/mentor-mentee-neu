/**
 * Quy tắc về đơn đăng ký làm Mentor (BR-14, BR-64 … BR-69).
 *
 * Phần checklist BR-14 nằm ở đây thay vì trong module hồ sơ, vì hai nơi cần dùng:
 * trang hồ sơ Mentor hiện checklist cho người dùng tự bổ sung, còn module đơn
 * dùng đúng checklist đó làm điều kiện chặn ở tầng server (BR-65). Khai ở hai chỗ
 * thì giao diện mở nút Gửi đơn mà server lại từ chối, hoặc ngược lại.
 */

/**
 * BR-67 · Bị từ chối thì được nộp lại sau 24 giờ.
 *
 * VÌ SAO CÓ MỐC CHỜ: BR-64 đã chặn hai đơn cùng chờ xét, nhưng không có mốc này
 * thì người bị từ chối nộp lại được ngay giây sau, với hồ sơ y nguyên — Admin
 * rơi vào vòng xét đi xét lại cùng một hồ sơ, và việc nộp lại liên tục thành
 * một cách gây áp lực lên người xét.
 *
 * VÌ SAO LÀ 24 GIỜ, KHÔNG PHẢI 7 NGÀY (đổi ở bản 1.17): bản đầu đặt 7 ngày mà
 * không ghi lý do. Mốc đó phạt cả người hợp tác: lý do từ chối là bắt buộc và
 * hộp thoại còn yêu cầu Admin "nêu cụ thể cần bổ sung gì để lần sau họ làm
 * đúng" — tức là hệ thống mong người ta sửa rồi quay lại, xong lại chặn họ một
 * tuần. Người sửa xong trong mười lăm phút bị đối xử y như người không sửa gì.
 *
 * 24 giờ giữ được mục tiêu chống nộp lại máy móc, mà vẫn đủ ngắn để người thật
 * sự bổ sung hồ sơ không bỏ cuộc. Đo bằng GIỜ chứ không bằng ngày để mốc là một
 * thời điểm cụ thể, không nhập nhằng "từ đầu ngày hôm sau".
 */
export const REAPPLY_AFTER_HOURS = 24;

/** Lý do muốn trở thành Mentor */
export const MOTIVATION_MIN = 50;
export const MOTIVATION_MAX = 2000;

/** BR-14 · Giới thiệu bản thân tối thiểu 100 ký tự mới được gửi đơn */
export const MIN_BIO_FOR_APPLICATION = 100;

/** Bảy điều kiện của BR-14, đúng thứ tự hiện trên checklist ở UC-26 bước 2 */
export interface MentorEligibility {
  hasMentorType: boolean;
  hasHeadline: boolean;
  hasBio: boolean;
  hasExperience: boolean;
  hasField: boolean;
  hasSkill: boolean;
  hasTopic: boolean;
  isComplete: boolean;
}

/** Dữ liệu tối thiểu cần có để xét BR-14 */
export interface EligibilityInput {
  mentorType: unknown;
  headline: string | null | undefined;
  bio: string | null | undefined;
  experienceCount: number;
  fieldCount: number;
  skillCount: number;
  activeTopicCount: number;
}

/**
 * BR-14 · Bảy điều kiện để được gửi đơn làm Mentor.
 *
 * Ảnh đại diện KHÔNG nằm trong danh sách này — xem nhật ký thay đổi bản 1.4 của
 * tài liệu nghiệp vụ. Chỉ đếm chủ đề đang bật: chủ đề đã tắt thì Mentee không
 * thấy nên không tính là đã khai.
 */
export function checkEligibility(input: EligibilityInput): MentorEligibility {
  const checks = {
    hasMentorType: Boolean(input.mentorType),
    hasHeadline: Boolean(input.headline?.trim()),
    hasBio: (input.bio?.trim().length ?? 0) >= MIN_BIO_FOR_APPLICATION,
    hasExperience: input.experienceCount > 0,
    hasField: input.fieldCount > 0,
    hasSkill: input.skillCount > 0,
    hasTopic: input.activeTopicCount > 0,
  };

  return {
    ...checks,
    isComplete: Object.values(checks).every(Boolean),
  };
}

/** Tên tiếng Việt của từng điều kiện, dùng trong thông báo lỗi ở tầng server */
export const ELIGIBILITY_LABELS: Record<
  keyof Omit<MentorEligibility, 'isComplete'>,
  string
> = {
  hasMentorType: 'chọn loại Mentor',
  hasHeadline: 'nhập tiêu đề nghề nghiệp',
  hasBio: `viết giới thiệu bản thân từ ${MIN_BIO_FOR_APPLICATION} ký tự`,
  hasExperience: 'thêm ít nhất 1 kinh nghiệm',
  hasField: 'chọn ít nhất 1 lĩnh vực mentoring',
  hasSkill: 'chọn ít nhất 1 kỹ năng',
  hasTopic: 'khai ít nhất 1 chủ đề có thể hỗ trợ',
};

/** Liệt kê những điều kiện còn thiếu, để câu báo lỗi nói rõ phải làm gì */
export function missingRequirements(eligibility: MentorEligibility): string[] {
  return (
    Object.keys(ELIGIBILITY_LABELS) as (keyof typeof ELIGIBILITY_LABELS)[]
  )
    .filter((key) => !eligibility[key])
    .map((key) => ELIGIBILITY_LABELS[key]);
}

/** BR-67 · Mốc được nộp đơn lại sau khi bị từ chối */
export function reapplyAt(rejectedAt: Date): Date {
  return new Date(rejectedAt.getTime() + REAPPLY_AFTER_HOURS * 3_600_000);
}
