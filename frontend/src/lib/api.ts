/**
 * Lớp gọi API tới backend NestJS.
 *
 * Hai điểm cần biết:
 *  - `credentials: 'include'` để trình duyệt gửi kèm cookie httpOnly chứa
 *    refresh token (BR-08). Không có nó thì không gia hạn được phiên.
 *  - Access token giữ trong bộ nhớ, không lưu localStorage. Mất khi tải lại
 *    trang, nhưng lúc đó gọi /auth/refresh là lấy lại được. Cách này an toàn
 *    hơn vì mã JavaScript độc hại không đọc được token từ localStorage.
 */
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api';

/** Gốc của backend, bỏ phần `/api`. Ảnh tải lên là tệp tĩnh nên nằm ngoài `/api` */
const MEDIA_ORIGIN = API_URL.replace(/\/api\/?$/, '');

/**
 * Đổi đường dẫn ảnh trong database thành địa chỉ tải được.
 *
 * Backend lưu đường dẫn tương đối (`/uploads/avatars/…`) để dữ liệu không phụ
 * thuộc cổng hay tên miền. Việc ghép với gốc của API dồn hết vào đây, nên chỉ
 * một chỗ phải sửa nếu sau này đổi sang lưu ảnh ở dịch vụ ngoài.
 *
 * Địa chỉ đầy đủ (`https://…`) được giữ nguyên, phục vụ dữ liệu mẫu trỏ ra ngoài.
 */
export function mediaUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  return path.startsWith('/') ? `${MEDIA_ORIGIN}${path}` : path;
}

export interface ApiUser {
  id: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  roles: ('MENTEE' | 'MENTOR' | 'ADMIN')[];
  emailVerified: boolean;
}

export interface AuthResult {
  accessToken: string;
  user: ApiUser;
}

export interface CatalogItem {
  id: string;
  name: string;
  slug?: string;
}

export interface Catalog {
  fields: CatalogItem[];
  skills: CatalogItem[];
  majors: CatalogItem[];
}

export interface MenteeProfile extends ApiUser {
  cohortYear: number | null;
  major: CatalogItem | null;
  bio: string | null;
  goals: string | null;
  interests: CatalogItem[];
  skills: CatalogItem[];
  completedSessionCount: number;
  /** Mức hoàn thiện hồ sơ, 0–100 */
  completeness: number;
}

/**
 * Hồ sơ Mentee khi người khác xem (UC-06b, BR-13b).
 *
 * Khác `MenteeProfile` ở ba điểm: có `email` để liên lạc trực tiếp, không có
 * `completeness` (lời nhắc chỉ dành cho chính chủ), và có thêm bối cảnh về
 * quan hệ giữa người xem với Mentee này.
 */
export interface MenteeProfileForViewer {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  /** BR-13b · Chỉ Mentor đã có buổi hẹn, hoặc Quản trị viên, nhận được */
  email: string;
  cohortYear: number | null;
  major: CatalogItem | null;
  bio: string | null;
  goals: string | null;
  interests: CatalogItem[];
  skills: CatalogItem[];
  completedSessionCount: number;
  joinedAt: string;
  /** Người xem đang xem với tư cách gì */
  viewerRelation: 'MENTOR' | 'ADMIN';
  /** Số buổi giữa Mentee này và Mentor đang xem. 0 khi người xem là Admin */
  sessionCountWithViewer: number;
}

export interface UpdateMenteeProfileInput {
  fullName?: string;
  cohortYear?: number | null;
  majorId?: string | null;
  bio?: string | null;
  goals?: string | null;
  fieldIds?: string[];
  skillIds?: string[];
}

// --- Hồ sơ Mentor (M-04) ---------------------------------------------------

export type MentorType =
  | 'STUDENT'
  | 'ALUMNI'
  | 'LECTURER'
  | 'PROFESSIONAL'
  | 'ENTERPRISE_PARTNER';

export type ExperienceType = 'EDUCATION' | 'WORK' | 'INTERNSHIP';

export type MentorStatus =
  | 'DRAFT'
  | 'PENDING'
  | 'ACTIVE'
  | 'SUSPENDED'
  | 'REVOKED';

export interface Experience {
  id: string;
  type: ExperienceType;
  organization: string;
  title: string;
  /** Dạng YYYY-MM-DD */
  startDate: string;
  endDate: string | null;
  description: string | null;
}

export interface Topic {
  id: string;
  title: string;
  field: CatalogItem | null;
  description: string | null;
  isActive: boolean;
}

/** Checklist điều kiện gửi đơn làm Mentor (BR-14) */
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

export interface MentorProfile {
  exists: boolean;
  status: MentorStatus;
  /**
   * Lý do bị tạm ngưng hoặc bị thu hồi vai trò Mentor (BR-71, BR-74).
   * Chỉ có giá trị khi `status` là SUSPENDED hoặc REVOKED — backend tự lọc,
   * nên giao diện không cần kiểm trạng thái trước khi hiện.
   */
  statusReason: string | null;
  statusChangedAt: string | null;
  fullName: string;
  avatarUrl: string | null;
  mentorType: MentorType | null;
  headline: string | null;
  bio: string | null;
  yearsExperience: number;
  currentPosition: string | null;
  company: string | null;
  major: CatalogItem | null;
  cohortYear: number | null;
  fields: CatalogItem[];
  skills: CatalogItem[];
  experiences: Experience[];
  topics: Topic[];
  ratingAvg: number | null;
  ratingCount: number;
  completedSessionCount: number;
  eligibility: MentorEligibility;
}

export interface UpdateMentorProfileInput {
  mentorType?: MentorType;
  headline?: string | null;
  bio?: string | null;
  yearsExperience?: number;
  currentPosition?: string | null;
  company?: string | null;
  majorId?: string | null;
  cohortYear?: number | null;
  fieldIds?: string[];
  skillIds?: string[];
}

export interface ExperienceInput {
  type: ExperienceType;
  organization: string;
  title: string;
  startDate: string;
  endDate?: string | null;
  description?: string | null;
}

export interface TopicInput {
  title: string;
  fieldId?: string | null;
  description?: string | null;
  isActive?: boolean;
}

// --- Lịch rảnh Mentor (M-08) ----------------------------------------------

/** Hình thức Mentor nhận hẹn */
export type AcceptedMode = 'ONLINE' | 'OFFLINE' | 'BOTH';

export interface AvailabilityRule {
  id: string;
  /** 0 = Chủ nhật … 6 = Thứ bảy */
  weekday: number;
  /** Số phút từ nửa đêm. 1140 = 19:00 */
  startMinute: number;
  endMinute: number;
  /** Số buổi sinh ra từ khung này. 0 nghĩa là khung ngắn hơn thời lượng buổi */
  slotCount: number;
}

export interface AvailabilityException {
  id: string;
  /** Dạng YYYY-MM-DD */
  startDate: string;
  endDate: string;
  reason: string | null;
}

export interface Slot {
  /** Mốc ISO theo UTC */
  startAt: string;
  endAt: string;
  available: boolean;
  reason?: 'BOOKED' | 'TOO_SOON';
}

export interface SlotDay {
  /** Ngày theo giờ Việt Nam, dạng YYYY-MM-DD */
  date: string;
  weekday: number;
  slots: Slot[];
  availableCount: number;
}

export interface Availability {
  hasMentorProfile: boolean;
  status: MentorStatus;
  sessionDurationMinutes: number;
  /** BR-26 · Nghỉ giữa hai buổi liền nhau. 0 = các buổi kề sát nhau */
  bufferMinutes: number;
  acceptedMode: AcceptedMode;
  defaultMeetingUrl: string | null;
  defaultLocation: string | null;
  autoConfirm: boolean;
  rules: AvailabilityRule[];
  exceptions: AvailabilityException[];
  slotsPerWeek: number;
  /** Số buổi đã đặt nay nằm ngoài khung giờ hiện tại — chỉ để cảnh báo (BR-31) */
  sessionsOutsideRules: number;
  /** Bản xem trước lịch trống 2 tuần tới */
  preview: SlotDay[];
}

export interface UpdateAvailabilityConfigInput {
  sessionDurationMinutes?: number;
  bufferMinutes?: number;
  acceptedMode?: AcceptedMode;
  defaultMeetingUrl?: string | null;
  defaultLocation?: string | null;
  autoConfirm?: boolean;
}

export interface AvailabilityRuleInput {
  weekday: number;
  startMinute: number;
  endMinute: number;
}

export interface AvailabilityExceptionInput {
  startDate: string;
  endDate: string;
  reason?: string | null;
}

// --- Tìm kiếm và chi tiết Mentor (M-06, M-07) ------------------------------

export interface MentorCard {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  mentorType: MentorType;
  headline: string | null;
  company: string | null;
  major: CatalogItem | null;
  yearsExperience: number;
  /** Tối đa 3 lĩnh vực, dùng để hiển thị trên thẻ */
  fields: CatalogItem[];
  /** Tổng số lĩnh vực mentor đăng ký, dùng để tính nhãn "+N" */
  fieldCount: number;
  /** null khi chưa đủ 3 đánh giá (BR-23) */
  ratingAvg: number | null;
  ratingCount: number;
  completedSessionCount: number;
  sessionDurationMinutes: number;
  acceptedMode: AcceptedMode;
  topicCount: number;
}

export interface MentorSearchResult {
  items: MentorCard[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface PublicReview {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  menteeName: string;
  menteeAvatarUrl: string | null;
  topicText: string;
}

export interface ReviewList {
  items: PublicReview[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface MentorDetail {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  mentorType: MentorType;
  headline: string | null;
  bio: string | null;
  yearsExperience: number;
  currentPosition: string | null;
  company: string | null;
  major: CatalogItem | null;
  cohortYear: number | null;
  fields: CatalogItem[];
  skills: CatalogItem[];
  experiences: {
    type: ExperienceType;
    organization: string;
    title: string;
    startDate: string;
    endDate: string | null;
    description: string | null;
  }[];
  topics: {
    id: string;
    title: string;
    description: string | null;
    field: CatalogItem | null;
  }[];
  ratingAvg: number | null;
  ratingCount: number;
  completedSessionCount: number;
  ratingBreakdown: {
    star5: number;
    star4: number;
    star3: number;
    star2: number;
    star1: number;
  };
  sessionDurationMinutes: number;
  acceptedMode: AcceptedMode;
  defaultLocation: string | null;
  autoConfirm: boolean;
  hasAvailability: boolean;
  joinedAt: string;
  recentReviews: PublicReview[];
}

// --- Đặt lịch mentoring (M-09) ---------------------------------------------

/** Hình thức của một buổi cụ thể. Khác `AcceptedMode` vì không có BOTH */
export type SessionMode = 'ONLINE' | 'OFFLINE';

export interface SlotHold {
  mentorId: string;
  startAt: string;
  endAt: string;
  /** Hết mốc này thì slot trở lại trống (BR-36) */
  expiresAt: string;
  /**
   * Số giây còn lại do server tính. Đồng hồ đếm ngược dùng số này thay vì tự
   * trừ `expiresAt` cho giờ máy, để không sai khi đồng hồ máy người dùng lệch.
   */
  secondsLeft: number;
}

export interface BookingCalendar {
  days: SlotDay[];
  /** Lượt giữ chỗ còn hiệu lực của chính mình, dùng để dựng lại đồng hồ */
  hold: SlotHold | null;
  pendingCount: number;
  /** BR-35 · Tối đa 3 yêu cầu chờ */
  pendingLimit: number;
}

export interface CreateBookingInput {
  mentorId: string;
  startAt: string;
  /** Bỏ trống khi chọn "Chủ đề khác", khi đó phải có `topicText` (BR-38) */
  topicId?: string | null;
  topicText?: string | null;
  mode: SessionMode;
  goal: string;
  supportContent: string;
  menteeMessage?: string | null;
}

export interface BookedSession {
  id: string;
  status: 'PENDING' | 'CONFIRMED';
  /** true khi Mentor bật tự động xác nhận (BR-40) */
  autoConfirmed: boolean;
  mentorId: string;
  mentorName: string;
  topicText: string;
  startAt: string;
  endAt: string;
  durationMinutes: number;
  mode: SessionMode;
  meetingUrl: string | null;
  location: string | null;
  /** Mốc yêu cầu tự hết hạn nếu Mentor không phản hồi. Null khi đã xác nhận */
  respondBy: string | null;
}

// --- Lịch hẹn của tôi (M-10, M-11) -----------------------------------------

/** Bảy trạng thái của vòng đời buổi mentoring (mục 5.1 của đặc tả nghiệp vụ) */
export type SessionStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'REJECTED'
  | 'EXPIRED'
  | 'NO_SHOW';

export type SessionViewRole = 'MENTEE' | 'MENTOR';

/**
 * Bốn tab của trang Lịch hẹn. Nghĩa của TO_REVIEW đổi theo vai: Mentee cần viết
 * đánh giá, còn Mentor cần chốt kết quả buổi đã diễn ra.
 */
export type SessionTab = 'PENDING' | 'UPCOMING' | 'TO_REVIEW' | 'PAST';

export interface SessionParty {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  /** Có khi bên kia là Mentor */
  headline: string | null;
  /** Có khi bên kia là Mentee */
  cohortYear: number | null;
  majorName: string | null;
}

/**
 * Hai loại hủy do hai bên tự thực hiện (BR-48, BR-48b).
 *
 * `EARLY` còn ≥ 24 giờ: hủy bình thường. `LATE` còn dưới 24 giờ: vẫn hủy được
 * nhưng phải giải thích dài hơn, bên kia được báo là hủy sát giờ, và lượt hủy
 * được tính vào bộ đếm cảnh báo BR-51.
 */
export type CancelKind = 'EARLY' | 'LATE';

export interface SessionItem {
  id: string;
  status: SessionStatus;
  /** Vai của người đang xem trong buổi này */
  viewerRole: SessionViewRole;
  party: SessionParty;

  topicText: string;
  goal: string;
  supportContent: string;
  menteeMessage: string | null;

  startAt: string;
  endAt: string;
  durationMinutes: number;
  mode: SessionMode;

  meetingUrl: string | null;
  location: string | null;
  mentorNote: string | null;
  rejectReason: string | null;
  cancelReason: string | null;
  cancelledByRole: 'MENTEE' | 'MENTOR' | 'ADMIN' | 'SYSTEM' | null;
  /** BR-48b · Lượt hủy này có phải hủy sát giờ không (chỉ có nghĩa khi CANCELLED) */
  isLateCancel: boolean;
  autoConfirmed: boolean;

  /** Mốc yêu cầu tự hết hạn (BR-45). Chỉ có khi đang PENDING */
  respondBy: string | null;
  hasReview: boolean;
  /** BR-48 · Backend tính sẵn để hai bên thấy giống nhau */
  canCancel: boolean;
  /**
   * BR-48, BR-48b · Hủy ngay lúc này là hủy sớm hay hủy muộn.
   *
   * `null` nghĩa là không hủy được nữa. Luôn khớp với `canCancel` vì cùng do
   * backend suy ra từ một hàm — giao diện không tự so giờ để tránh hai bên
   * thấy hai câu trả lời khác nhau.
   */
  cancelKind: CancelKind | null;
  /** BR-43 · Người đang xem có được xác nhận/từ chối không */
  canRespond: boolean;
  /** BR-52 · Mentor được đánh dấu buổi đã hoàn thành không */
  canComplete: boolean;
  /** BR-54 · Mentor được đánh dấu vắng mặt không, chỉ trong 48 giờ */
  canMarkNoShow: boolean;
  /** BR-53 · Mốc hệ thống tự cho là hoàn thành nếu Mentor không chốt */
  autoCompleteAt: string | null;
  noShowReason: string | null;
  /** BR-63 · Chỉ Mentor của buổi đó nhận được nội dung, Mentee luôn nhận null */
  mentorPrivateNote: string | null;
  completedAt: string | null;
  /** Đánh giá của buổi này, kèm sẵn để hiện và sửa không cần gọi thêm API */
  review: MyReview | null;
  /** BR-57 · Mentee đánh giá được buổi này không */
  canReview: boolean;
  createdAt: string;
}

/** Đánh giá của chính người đang đăng nhập (M-13) */
export interface MyReview {
  id: string;
  rating: number;
  comment: string | null;
  /** BR-60 · Mốc hết quyền sửa, 24 giờ kể từ khi gửi */
  editableUntil: string;
  /** Chỉ đúng với chính Mentee và chỉ trong 24 giờ */
  canEdit: boolean;
  /** BR-61 · Bị Quản trị viên ẩn: không hiện công khai, không tính vào điểm */
  isHidden: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MentorRating {
  /** Null khi Mentor chưa đủ 3 đánh giá (BR-23) */
  ratingAvg: number | null;
  ratingCount: number;
}

export interface ReviewResult {
  review: MyReview;
  mentorRating: MentorRating;
}

export interface SaveReviewInput {
  rating: number;
  comment?: string | null;
}

export interface SessionTabCounts {
  pending: number;
  upcoming: number;
  toReview: number;
  past: number;
}

export interface SessionList {
  items: SessionItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  counts: SessionTabCounts;
}

export interface ConfirmSessionInput {
  /** Bỏ trống thì backend lấy link mặc định trong hồ sơ Mentor (BR-47) */
  meetingUrl?: string | null;
  location?: string | null;
  mentorNote?: string | null;
}

// --- Đăng ký làm Mentor (M-14) ---------------------------------------------

export type ApplicationStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

/** Checklist 7 điều kiện của BR-14 */
export interface MentorApplicationEligibility {
  hasMentorType: boolean;
  hasHeadline: boolean;
  hasBio: boolean;
  hasExperience: boolean;
  hasField: boolean;
  hasSkill: boolean;
  hasTopic: boolean;
  isComplete: boolean;
}

export interface MentorApplication {
  id: string;
  status: ApplicationStatus;
  motivation: string;
  submittedAt: string;
  reviewedAt: string | null;
  reviewedByName: string | null;
  rejectReason: string | null;
  /**
   * BR-67 · Mốc được nộp lại, 24 giờ sau khi bị từ chối (bản 1.17 giảm từ 7
   * ngày). Hiển thị phải kèm GIỜ, không chỉ ngày — ở mức 24 giờ thì sai số một
   * ngày bằng đúng một nửa quy định.
   */
  canReapplyAt: string | null;
}

export interface MyApplicationState {
  /** BR-69 · Đã là Mentor thì ẩn hoàn toàn chức năng đăng ký */
  isMentor: boolean;
  eligibility: MentorApplicationEligibility;
  canApply: boolean;
  blockedReason: string | null;
  latest: MentorApplication | null;
}

/** Bản chụp hồ sơ lúc gửi đơn (BR-66). Admin xét dựa trên bản này */
export interface ApplicationSnapshot {
  capturedAt?: string;
  fullName?: string;
  mentorType?: string | null;
  headline?: string | null;
  bio?: string | null;
  yearsExperience?: number;
  currentPosition?: string | null;
  company?: string | null;
  cohortYear?: number | null;
  major?: string | null;
  fields?: string[];
  skills?: string[];
  experiences?: {
    type: string;
    organization: string;
    title: string;
    startDate: string;
    endDate: string | null;
    description: string | null;
  }[];
  topics?: { title: string; description: string | null }[];
}

export interface ApplicationForReview extends MentorApplication {
  userId: string;
  fullName: string;
  email: string;
  avatarUrl: string | null;
  joinedAt: string;
  menteeSessionCount: number;
  profileSnapshot: ApplicationSnapshot | null;
  /** Ngoại lệ E5 · hồ sơ đã đổi sau khi gửi đơn */
  profileChangedSinceSubmit: boolean;
}

export interface ApplicationList {
  items: ApplicationForReview[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  pendingCount: number;
}

/** Lỗi từ API, đã lấy sẵn thông báo tiếng Việt do backend trả về */
// --- Thông báo in-app (M-16, BR-75) ----------------------------------------

/** Sáu mốc thông báo của BR-75. N-04 đã cắt từ bản 1.6, enum xóa ở bản 1.18 */
export type NotificationType =
  | 'NEW_REQUEST'
  | 'REQUEST_CONFIRMED'
  | 'REQUEST_REJECTED'
  | 'SESSION_CANCELLED'
  | 'SESSION_COMPLETED'
  | 'APPLICATION_REVIEWED';

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  body: string | null;
  /** Đường dẫn nội bộ, bấm vào là tới đúng chỗ */
  linkUrl: string | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationList {
  items: AppNotification[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  /** Số chưa đọc trên toàn hộp thư, không phụ thuộc bộ lọc hay trang */
  unreadCount: number;
}

export interface MarkReadResult {
  notification: AppNotification;
  unreadCount: number;
}

export interface MarkAllReadResult {
  markedCount: number;
  unreadCount: number;
}

// --- Quản trị (M-15) -------------------------------------------------------

export type UserRole = 'MENTEE' | 'MENTOR' | 'ADMIN';
export type UserStatus = 'ACTIVE' | 'LOCKED';

/** BR-74 · Mọi hành động đổi trạng thái của Admin đều phải nêu lý do */
export const ADMIN_REASON_MIN = 10;
export const ADMIN_REASON_MAX = 1000;

interface Paged {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

// --- A-01 · Bảng điều khiển -----------------------------------------------

/** Một việc đang chờ Quản trị viên xử lý */
export interface AdminTodoItem {
  key: string;
  label: string;
  count: number;
  /** Màn hình xử lý việc này, bộ lọc do backend ghép sẵn */
  href: string;
  /** Mốc của mục chờ lâu nhất trong nhóm, null khi nhóm trống */
  oldestAt: string | null;
}

/** BR-51 · Người dùng đã đạt ngưỡng hủy muộn trong cửa sổ đếm */
export interface AdminLateCancelWarning {
  userId: string;
  fullName: string;
  lateCancelCount: number;
  lastCancelledAt: string;
}

export interface AdminDashboard {
  generatedAt: string;
  todo: AdminTodoItem[];
  lateCancelWarnings: AdminLateCancelWarning[];
  /** Ngưỡng và cửa sổ của BR-51 do backend giữ, giao diện chỉ hiện lại */
  lateCancelThreshold: number;
  lateCancelWindowDays: number;
  users: {
    total: number;
    active: number;
    locked: number;
    newLast7Days: number;
    /** Một người có thể mang nhiều vai, nên tổng ở đây lớn hơn `total` */
    byRole: Partial<Record<UserRole, number>>;
  };
  mentors: { byStatus: Partial<Record<MentorStatus, number>> };
  sessions: {
    byStatus: Partial<Record<SessionStatus, number>>;
    upcomingNext7Days: number;
    completedLast30Days: number;
  };
  reviews: { total: number; visible: number; hidden: number };
}

export interface AdminUser {
  id: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  status: UserStatus;
  roles: UserRole[];
  emailVerified: boolean;
  joinedAt: string;
  lockedAt: string | null;
  lockedReason: string | null;
  lockedByName: string | null;
  menteeSessionCount: number;
  mentorSessionCount: number;
  mentorStatus: MentorStatus | null;
  /** BR-51 · Số lượt hủy muộn trong 30 ngày gần nhất. Hủy sớm không tính */
  lateCancelCount30d: number;
  /** BR-51 · Đã đạt ngưỡng cảnh báo chưa. Ngưỡng do backend giữ */
  hasLateCancelWarning: boolean;
  /** BR-10 · Admin không tự khóa chính mình, nên nút bị vô hiệu hóa */
  isSelf: boolean;
}

export interface AdminUserList extends Paged {
  items: AdminUser[];
}

export interface LockUserResult {
  user: AdminUser;
  /** Số buổi hẹn trong tương lai bị hủy tự động theo BR-70 */
  cancelledSessions: number;
}

export interface AdminMentor {
  userId: string;
  fullName: string;
  email: string;
  avatarUrl: string | null;
  status: MentorStatus;
  mentorType: MentorType | null;
  headline: string | null;
  /** Null khi chưa đủ 3 đánh giá (BR-23) */
  ratingAvg: number | null;
  ratingCount: number;
  completedSessionCount: number;
  activeSessionCount: number;
  approvedAt: string | null;
  statusChangedAt: string | null;
  statusReason: string | null;
  statusChangedByName: string | null;
  accountLocked: boolean;
}

export interface AdminMentorList extends Paged {
  items: AdminMentor[];
}

export interface AdminReview {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  mentorId: string;
  mentorName: string;
  menteeName: string;
  topicText: string;
  sessionId: string;
  isHidden: boolean;
  hiddenAt: string | null;
  hiddenReason: string | null;
  hiddenByName: string | null;
}

export interface AdminReviewList extends Paged {
  items: AdminReview[];
  hiddenCount: number;
}

export interface AdminSession {
  id: string;
  status: SessionStatus;
  topicText: string;
  startAt: string;
  endAt: string;
  durationMinutes: number;
  mode: SessionMode;
  mentorId: string;
  mentorName: string;
  menteeId: string;
  menteeName: string;
  cancelReason: string | null;
  cancelledByRole: string | null;
  rejectReason: string | null;
  noShowReason: string | null;
  /** BR-72 · Admin còn hủy được không */
  canCancel: boolean;
  createdAt: string;
}

export interface AdminSessionList extends Paged {
  items: AdminSession[];
  countByStatus: Partial<Record<SessionStatus, number>>;
}

/** Ba loại danh mục dùng chung một bộ endpoint */
export type CatalogKind = 'fields' | 'skills' | 'majors';

export interface AdminCatalogItem {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
  sortOrder: number;
  /** Số hồ sơ đang chọn mục này, dùng để cảnh báo trước khi ngưng sử dụng */
  usageCount: number;
}

export interface UpsertCatalogItemInput {
  name: string;
  sortOrder?: number;
  isActive?: boolean;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly fieldErrors?: string[],
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

let accessToken: string | null = null;

export const tokenStore = {
  get: () => accessToken,
  set: (token: string | null) => {
    accessToken = token;
  },
};

/**
 * Ghép chuỗi truy vấn, bỏ qua tham số rỗng.
 *
 * Bỏ `undefined`, chuỗi rỗng và `page = 1` để địa chỉ gọi API gọn đúng bằng bộ
 * lọc đang thật sự áp dụng. Nhờ vậy khóa nhận diện lượt tải ở các màn hình quản
 * trị cũng gọn theo, và bấm đổi bộ lọc rồi bấm về mặc định không thành hai lượt
 * tải khác nhau cho cùng một kết quả.
 */
function buildQuery(params: Record<string, string | number | boolean | undefined>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === '') continue;
    if (key === 'page' && value === 1) continue;
    query.set(key, String(value));
  }
  return query.size > 0 ? `?${query}` : '';
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  /** Đặt false cho các lượt gọi công khai, khỏi thử gia hạn phiên vô ích */
  retryOnUnauthorized?: boolean;
}

async function request<T>(
  path: string,
  { method = 'GET', body, retryOnUnauthorized = true }: RequestOptions = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  const isForm = body instanceof FormData;

  // Với FormData thì KHÔNG tự đặt content-type: trình duyệt phải tự sinh header
  // kèm chuỗi phân tách boundary, đặt tay là hỏng phần thân yêu cầu
  if (body !== undefined && !isForm) headers['content-type'] = 'application/json';
  if (accessToken) headers.authorization = `Bearer ${accessToken}`;

  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    credentials: 'include',
    body:
      body === undefined ? undefined : isForm ? body : JSON.stringify(body),
  });

  // Access token hết hạn: thử gia hạn một lần rồi gọi lại
  if (res.status === 401 && retryOnUnauthorized && path !== '/auth/refresh') {
    const renewed = await tryRefresh();
    if (renewed) {
      return request<T>(path, { method, body, retryOnUnauthorized: false });
    }
  }

  if (res.status === 204) return undefined as T;

  const payload = await res.json().catch(() => null);

  if (!res.ok) {
    // NestJS trả `message` là chuỗi, hoặc mảng chuỗi khi lỗi kiểm tra dữ liệu
    const raw = (payload as { message?: string | string[] } | null)?.message;
    const list = Array.isArray(raw) ? raw : undefined;
    const message =
      list?.[0] ??
      (typeof raw === 'string' ? raw : 'Không kết nối được tới hệ thống.');
    throw new ApiError(message, res.status, list);
  }

  return payload as T;
}

async function tryRefresh(): Promise<boolean> {
  try {
    const res = await fetch(`${API_URL}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    });
    if (!res.ok) return false;
    const data = (await res.json()) as AuthResult;
    accessToken = data.accessToken;
    return true;
  } catch {
    return false;
  }
}

export const api = {
  // --- Xác thực -----------------------------------------------------------
  register: (body: { email: string; password: string; fullName: string }) =>
    request<AuthResult>('/auth/register', {
      method: 'POST',
      body,
      retryOnUnauthorized: false,
    }),

  login: (body: { email: string; password: string }) =>
    request<AuthResult>('/auth/login', {
      method: 'POST',
      body,
      retryOnUnauthorized: false,
    }),

  logout: () =>
    request<{ message: string }>('/auth/logout', {
      method: 'POST',
      retryOnUnauthorized: false,
    }),

  refresh: () =>
    request<AuthResult>('/auth/refresh', {
      method: 'POST',
      retryOnUnauthorized: false,
    }),

  me: () => request<ApiUser>('/auth/me'),

  verifyEmail: (token: string) =>
    request<{ message: string }>('/auth/verify-email', {
      method: 'POST',
      body: { token },
      retryOnUnauthorized: false,
    }),

  resendVerification: (email: string) =>
    request<{ message: string }>('/auth/resend-verification', {
      method: 'POST',
      body: { email },
      retryOnUnauthorized: false,
    }),

  forgotPassword: (email: string) =>
    request<{ message: string }>('/auth/forgot-password', {
      method: 'POST',
      body: { email },
      retryOnUnauthorized: false,
    }),

  resetPassword: (body: { token: string; password: string }) =>
    request<{ message: string }>('/auth/reset-password', {
      method: 'POST',
      body,
      retryOnUnauthorized: false,
    }),

  changePassword: (body: { currentPassword: string; newPassword: string }) =>
    request<{ message: string }>('/auth/change-password', {
      method: 'POST',
      body,
    }),

  // --- Danh mục và hồ sơ --------------------------------------------------
  catalog: () =>
    request<Catalog>('/catalog', { retryOnUnauthorized: false }),

  myProfile: () => request<MenteeProfile>('/me/profile'),

  updateMyProfile: (body: UpdateMenteeProfileInput) =>
    request<MenteeProfile>('/me/profile', { method: 'PATCH', body }),

  /**
   * UC-06b · Xem hồ sơ một Mentee.
   *
   * Cần đăng nhập, và chỉ Mentor đã có buổi hẹn với người này hoặc Quản trị
   * viên mới được (BR-13b). Không phải endpoint công khai như `mentorDetail`.
   */
  menteeProfile: (id: string) =>
    request<MenteeProfileForViewer>(`/mentees/${id}`),

  // --- Hồ sơ Mentor -------------------------------------------------------
  myMentorProfile: () => request<MentorProfile>('/me/mentor-profile'),

  updateMyMentorProfile: (body: UpdateMentorProfileInput) =>
    request<MentorProfile>('/me/mentor-profile', { method: 'PATCH', body }),

  addExperience: (body: ExperienceInput) =>
    request<MentorProfile>('/me/mentor-profile/experiences', {
      method: 'POST',
      body,
    }),

  updateExperience: (id: string, body: ExperienceInput) =>
    request<MentorProfile>(`/me/mentor-profile/experiences/${id}`, {
      method: 'PATCH',
      body,
    }),

  removeExperience: (id: string) =>
    request<MentorProfile>(`/me/mentor-profile/experiences/${id}`, {
      method: 'DELETE',
    }),

  addTopic: (body: TopicInput) =>
    request<MentorProfile>('/me/mentor-profile/topics', { method: 'POST', body }),

  updateTopic: (id: string, body: TopicInput) =>
    request<MentorProfile>(`/me/mentor-profile/topics/${id}`, {
      method: 'PATCH',
      body,
    }),

  removeTopic: (id: string) =>
    request<MentorProfile>(`/me/mentor-profile/topics/${id}`, {
      method: 'DELETE',
    }),

  // --- Lịch rảnh Mentor (M-08) --------------------------------------------
  myAvailability: () => request<Availability>('/me/availability'),

  updateAvailabilityConfig: (body: UpdateAvailabilityConfigInput) =>
    request<Availability>('/me/availability/config', { method: 'PATCH', body }),

  addAvailabilityRule: (body: AvailabilityRuleInput) =>
    request<Availability>('/me/availability/rules', { method: 'POST', body }),

  removeAvailabilityRule: (id: string) =>
    request<Availability>(`/me/availability/rules/${id}`, { method: 'DELETE' }),

  addAvailabilityException: (body: AvailabilityExceptionInput) =>
    request<Availability>('/me/availability/exceptions', {
      method: 'POST',
      body,
    }),

  removeAvailabilityException: (id: string) =>
    request<Availability>(`/me/availability/exceptions/${id}`, {
      method: 'DELETE',
    }),

  // --- Tìm kiếm Mentor (M-06, M-07) — công khai ---------------------------
  searchMentors: (query: string) =>
    request<MentorSearchResult>(`/mentors${query ? `?${query}` : ''}`, {
      retryOnUnauthorized: false,
    }),

  mentorDetail: (id: string) =>
    request<MentorDetail>(`/mentors/${id}`, { retryOnUnauthorized: false }),

  mentorReviews: (id: string, page = 1) =>
    request<ReviewList>(`/mentors/${id}/reviews?page=${page}`, {
      retryOnUnauthorized: false,
    }),

  mentorSlots: (id: string, range?: { from?: string; to?: string }) => {
    const query = new URLSearchParams();
    if (range?.from) query.set('from', range.from);
    if (range?.to) query.set('to', range.to);
    const suffix = query.size > 0 ? `?${query}` : '';
    return request<SlotDay[]>(`/mentors/${id}/slots${suffix}`, {
      retryOnUnauthorized: false,
    });
  },

  // --- Đặt lịch mentoring (M-09) ------------------------------------------

  /**
   * Lịch trống để đặt hẹn. Khác `mentorSlots` ở chỗ cần đăng nhập, nhờ đó slot
   * mình đang giữ không bị gạch mờ (BR-36c) và biết được số yêu cầu đang chờ.
   */
  bookingCalendar: (
    mentorId: string,
    range?: { from?: string; to?: string },
  ) => {
    const query = new URLSearchParams({ mentorId });
    if (range?.from) query.set('from', range.from);
    if (range?.to) query.set('to', range.to);
    return request<BookingCalendar>(`/bookings/calendar?${query}`);
  },

  currentHold: () => request<SlotHold | null>('/bookings/holds/current'),

  /** Giữ slot 10 phút để Mentee kịp mô tả nhu cầu (BR-36) */
  createHold: (body: { mentorId: string; startAt: string }) =>
    request<SlotHold>('/bookings/holds', { method: 'POST', body }),

  releaseHold: () => request<void>('/bookings/holds', { method: 'DELETE' }),

  createBooking: (body: CreateBookingInput) =>
    request<BookedSession>('/bookings', { method: 'POST', body }),

  // --- Ảnh đại diện (BR-11) -----------------------------------------------

  uploadAvatar: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return request<{ avatarUrl: string }>('/me/avatar', {
      method: 'POST',
      body: form,
    });
  },

  removeAvatar: () =>
    request<{ avatarUrl: null }>('/me/avatar', { method: 'DELETE' }),

  // --- Lịch hẹn của tôi (M-10, M-11) --------------------------------------

  mySessions: (params: {
    role: SessionViewRole;
    tab: SessionTab;
    page?: number;
  }) => {
    const query = new URLSearchParams({ role: params.role, tab: params.tab });
    if (params.page && params.page > 1) query.set('page', String(params.page));
    return request<SessionList>(`/me/sessions?${query}`);
  },

  sessionDetail: (id: string) => request<SessionItem>(`/me/sessions/${id}`),

  /** UC-17 · Mentor xác nhận yêu cầu */
  confirmSession: (id: string, body: ConfirmSessionInput) =>
    request<SessionItem>(`/me/sessions/${id}/confirm`, {
      method: 'POST',
      body,
    }),

  /** UC-18 · Mentor từ chối, bắt buộc nêu lý do (BR-44) */
  rejectSession: (id: string, reason: string) =>
    request<SessionItem>(`/me/sessions/${id}/reject`, {
      method: 'POST',
      body: { reason },
    }),

  /** UC-22 · Hủy buổi hẹn. Bên nào cũng gọi được (BR-48, BR-49) */
  cancelSession: (id: string, reason: string) =>
    request<SessionItem>(`/me/sessions/${id}/cancel`, {
      method: 'POST',
      body: { reason },
    }),

  /** UC-23 · Mentor đánh dấu buổi đã hoàn thành (BR-52) */
  completeSession: (id: string, privateNote?: string | null) =>
    request<SessionItem>(`/me/sessions/${id}/complete`, {
      method: 'POST',
      body: { privateNote: privateNote ?? null },
    }),

  /** UC-23 · Mentor đánh dấu vắng mặt (BR-54) */
  markSessionNoShow: (id: string, reason: string) =>
    request<SessionItem>(`/me/sessions/${id}/no-show`, {
      method: 'POST',
      body: { reason },
    }),

  // --- Đánh giá Mentor (M-13) ---------------------------------------------

  /** UC-24 · Mentee gửi đánh giá cho buổi đã hoàn thành */
  createReview: (sessionId: string, body: SaveReviewInput) =>
    request<ReviewResult>(`/me/sessions/${sessionId}/review`, {
      method: 'POST',
      body,
    }),

  /** BR-60 · Sửa đánh giá trong 24 giờ kể từ khi gửi */
  updateReview: (reviewId: string, body: SaveReviewInput) =>
    request<ReviewResult>(`/me/reviews/${reviewId}`, {
      method: 'PATCH',
      body,
    }),

  // --- Đăng ký làm Mentor (M-14) ------------------------------------------

  /** UC-26 · Checklist BR-14, đơn gần nhất, và lý do nếu chưa gửi được */
  myApplicationState: () =>
    request<MyApplicationState>('/me/mentor-application'),

  submitApplication: (motivation: string) =>
    request<MentorApplication>('/me/mentor-application', {
      method: 'POST',
      body: { motivation },
    }),

  // --- Quản trị · Đơn đăng ký Mentor (UC-27) ------------------------------

  adminApplications: (params: { status?: ApplicationStatus; page?: number }) => {
    const query = new URLSearchParams();
    if (params.status) query.set('status', params.status);
    if (params.page && params.page > 1) query.set('page', String(params.page));
    const suffix = query.size > 0 ? `?${query}` : '';
    return request<ApplicationList>(`/admin/mentor-applications${suffix}`);
  },

  approveApplication: (id: string) =>
    request<MentorApplication>(`/admin/mentor-applications/${id}/approve`, {
      method: 'POST',
    }),

  rejectApplication: (id: string, reason: string) =>
    request<MentorApplication>(`/admin/mentor-applications/${id}/reject`, {
      method: 'POST',
      body: { reason },
    }),

  // --- Thông báo in-app (UC-32) -------------------------------------------

  notifications: (params: { page?: number; unreadOnly?: boolean }) =>
    request<NotificationList>(`/me/notifications${buildQuery(params)}`),

  /** Lượt gọi nhẹ cho chuông ở đầu trang, khỏi tải cả danh sách */
  unreadNotificationCount: () =>
    request<{ unreadCount: number }>('/me/notifications/unread-count'),

  markNotificationRead: (id: string) =>
    request<MarkReadResult>(`/me/notifications/${id}/read`, { method: 'POST' }),

  markAllNotificationsRead: () =>
    request<MarkAllReadResult>('/me/notifications/read-all', { method: 'POST' }),

  // --- Quản trị · Bảng điều khiển (A-01) ----------------------------------

  adminDashboard: () => request<AdminDashboard>('/admin/dashboard'),

  // --- Quản trị · Người dùng (A-02) ---------------------------------------

  adminUsers: (params: {
    q?: string;
    role?: UserRole;
    status?: UserStatus;
    page?: number;
  }) => request<AdminUserList>(`/admin/users${buildQuery(params)}`),

  lockUser: (id: string, reason: string) =>
    request<LockUserResult>(`/admin/users/${id}/lock`, {
      method: 'POST',
      body: { reason },
    }),

  unlockUser: (id: string) =>
    request<AdminUser>(`/admin/users/${id}/unlock`, { method: 'POST' }),

  sendPasswordReset: (id: string) =>
    request<{ message: string }>(`/admin/users/${id}/send-password-reset`, {
      method: 'POST',
    }),

  // --- Quản trị · Mentor (A-03) -------------------------------------------

  adminMentors: (params: {
    q?: string;
    status?: MentorStatus;
    mentorType?: MentorType;
    minRating?: number;
    sort?: 'sessions' | 'rating' | 'newest';
    page?: number;
  }) => request<AdminMentorList>(`/admin/mentors${buildQuery(params)}`),

  suspendMentor: (id: string, reason: string) =>
    request<AdminMentor>(`/admin/mentors/${id}/suspend`, {
      method: 'POST',
      body: { reason },
    }),

  activateMentor: (id: string) =>
    request<AdminMentor>(`/admin/mentors/${id}/activate`, { method: 'POST' }),

  revokeMentor: (id: string, reason: string) =>
    request<AdminMentor>(`/admin/mentors/${id}/revoke`, {
      method: 'POST',
      body: { reason },
    }),

  // --- Quản trị · Đánh giá (A-05) -----------------------------------------

  adminReviews: (params: {
    rating?: number;
    isHidden?: boolean;
    mentorId?: string;
    page?: number;
  }) => request<AdminReviewList>(`/admin/reviews${buildQuery(params)}`),

  hideReview: (id: string, reason: string) =>
    request<AdminReview>(`/admin/reviews/${id}/hide`, {
      method: 'POST',
      body: { reason },
    }),

  unhideReview: (id: string) =>
    request<AdminReview>(`/admin/reviews/${id}/unhide`, { method: 'POST' }),

  // --- Quản trị · Buổi mentoring (A-06) -----------------------------------

  adminSessions: (params: {
    status?: SessionStatus;
    mentorId?: string;
    from?: string;
    to?: string;
    page?: number;
  }) => request<AdminSessionList>(`/admin/sessions${buildQuery(params)}`),

  adminCancelSession: (id: string, reason: string) =>
    request<AdminSession>(`/admin/sessions/${id}/cancel`, {
      method: 'POST',
      body: { reason },
    }),

  // --- Quản trị · Danh mục (A-07) -----------------------------------------

  adminCatalog: (kind: CatalogKind) =>
    request<AdminCatalogItem[]>(`/admin/catalog/${kind}`),

  createCatalogItem: (kind: CatalogKind, body: UpsertCatalogItemInput) =>
    request<AdminCatalogItem>(`/admin/catalog/${kind}`, {
      method: 'POST',
      body,
    }),

  updateCatalogItem: (
    kind: CatalogKind,
    id: string,
    body: UpsertCatalogItemInput,
  ) =>
    request<AdminCatalogItem>(`/admin/catalog/${kind}/${id}`, {
      method: 'PATCH',
      body,
    }),

  removeCatalogItem: (kind: CatalogKind, id: string) =>
    request<{ message: string }>(`/admin/catalog/${kind}/${id}`, {
      method: 'DELETE',
    }),

  // --- Hệ thống -----------------------------------------------------------
  health: () =>
    request<{ status: string; database: string; tableCount: number }>(
      '/health',
      { retryOnUnauthorized: false },
    ),
};
