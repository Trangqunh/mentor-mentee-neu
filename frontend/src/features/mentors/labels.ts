import type { ExperienceType, MentorType } from '@/lib/api';

/**
 * BR-23 · Dưới ngưỡng này thì backend để `ratingAvg` là null và giao diện nói rõ
 * là chưa công bố điểm. Khai ở đây để mọi câu chữ trên giao diện lấy cùng một số,
 * khớp với `MIN_REVIEWS_TO_PUBLISH_RATING` bên backend.
 */
export const MIN_REVIEWS_TO_PUBLISH_RATING = 3;

/** 5 nhóm Mentor (QĐ-07) */
export const MENTOR_TYPE_LABELS: Record<MentorType, string> = {
  STUDENT: 'Sinh viên NEU',
  ALUMNI: 'Cựu sinh viên',
  LECTURER: 'Giảng viên',
  PROFESSIONAL: 'Người đi làm',
  ENTERPRISE_PARTNER: 'Đối tác doanh nghiệp',
};

export const MENTOR_TYPE_ORDER: MentorType[] = [
  'STUDENT',
  'ALUMNI',
  'LECTURER',
  'PROFESSIONAL',
  'ENTERPRISE_PARTNER',
];

export const EXPERIENCE_TYPE_LABELS: Record<ExperienceType, string> = {
  EDUCATION: 'Học tập',
  WORK: 'Làm việc',
  INTERNSHIP: 'Thực tập',
};

/** Hình thức mentor nhận (QĐ-05) */
export const ACCEPTED_MODE_LABELS: Record<string, string> = {
  ONLINE: 'Trực tuyến',
  OFFLINE: 'Gặp tại trường',
  BOTH: 'Trực tuyến hoặc gặp tại trường',
};

/** Hiển thị "09/2020 – 06/2024" hoặc "06/2023 – nay" */
export function formatPeriod(from: string, to: string | null): string {
  const fmt = (d: string) => {
    const [y, m] = d.split('-');
    return `${m}/${y}`;
  };
  return `${fmt(from)} – ${to ? fmt(to) : 'nay'}`;
}

/** "12/08/2026" theo giờ Việt Nam */
export function formatDate(value: string): string {
  return new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'short',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(new Date(value));
}
