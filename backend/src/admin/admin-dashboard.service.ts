import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  CANCEL_WARNING_THRESHOLD,
  CANCEL_WINDOW_DAYS,
  cancelWindowStart,
} from '../sessions/session-rules';
import {
  type AdminDashboardDto,
  type AdminLateCancelWarningDto,
  type AdminTodoItemDto,
} from './dto/admin.dto';

/** Cửa sổ "người dùng mới" ở phần tình hình chung */
const NEW_USER_WINDOW_DAYS = 7;

/** Cửa sổ "buổi sắp diễn ra" ở phần tình hình chung */
const UPCOMING_WINDOW_DAYS = 7;

/** Cửa sổ "buổi đã hoàn thành" ở phần tình hình chung */
const COMPLETED_WINDOW_DAYS = 30;

const DAY = 86_400_000;

/**
 * A-01 · Bảng điều khiển quản trị (M-15).
 *
 * Màn hình này ban đầu nằm ở nhóm SHOULD (S-01) và bị hoãn. Lý do làm bù:
 * năm màn hình còn lại đều là nơi XỬ LÝ việc, không màn hình nào cho biết
 * CÓ việc. Quản trị viên muốn biết hệ thống đang chờ mình xét đơn nào thì
 * phải mở lần lượt từng màn hình ra xem.
 *
 * Trường hợp rõ nhất là cảnh báo hủy muộn của BR-51. Quy tắc đã cài đúng, nhưng
 * nó chỉ hiện thành một cái cờ trên từng dòng của danh sách người dùng ở A-02 —
 * nghĩa là Quản trị viên chỉ thấy nếu tình cờ lật đúng tới trang có người đó.
 * Một quy tắc cảnh báo mà không ai nhìn thấy thì chưa hoàn thành việc của nó.
 * Bảng điều khiển là chỗ đúng cho nó.
 *
 * Theo QĐ-12, service này CHỈ ĐỌC. Không có hành động nào ở đây; mọi con số đều
 * dẫn người dùng sang màn hình chuyên trách để thao tác.
 */
@Injectable()
export class AdminDashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async get(): Promise<AdminDashboardDto> {
    const now = new Date();

    // Gom toàn bộ truy vấn vào một lượt chờ. Chúng độc lập với nhau nên chạy
    // tuần tự chỉ làm chậm trang mà không đổi kết quả.
    const [
      userTotal,
      userLocked,
      userNew,
      rolesGrouped,
      mentorsGrouped,
      sessionsGrouped,
      upcoming,
      completedRecent,
      reviewTotal,
      reviewHidden,
      pendingApplications,
      oldestPendingApplication,
      pendingSessions,
      oldestPendingSession,
      lockedUsersOldest,
      suspendedMentorsOldest,
      hiddenReviewsOldest,
      lateCancels,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.count({ where: { status: 'LOCKED' } }),
      this.prisma.user.count({
        where: {
          createdAt: {
            gte: new Date(now.getTime() - NEW_USER_WINDOW_DAYS * DAY),
          },
        },
      }),
      this.prisma.userRole.groupBy({ by: ['role'], _count: true }),
      this.prisma.mentorProfile.groupBy({ by: ['status'], _count: true }),
      this.prisma.mentoringSession.groupBy({ by: ['status'], _count: true }),
      this.prisma.mentoringSession.count({
        where: {
          status: { in: ['PENDING', 'CONFIRMED'] },
          startAt: {
            gte: now,
            lte: new Date(now.getTime() + UPCOMING_WINDOW_DAYS * DAY),
          },
        },
      }),
      this.prisma.mentoringSession.count({
        where: {
          status: 'COMPLETED',
          endAt: { gte: new Date(now.getTime() - COMPLETED_WINDOW_DAYS * DAY) },
        },
      }),
      this.prisma.review.count(),
      this.prisma.review.count({ where: { isHidden: true } }),

      // --- Việc cần làm ---
      this.prisma.mentorApplication.count({ where: { status: 'PENDING' } }),
      this.prisma.mentorApplication.findFirst({
        where: { status: 'PENDING' },
        orderBy: { submittedAt: 'asc' },
        select: { submittedAt: true },
      }),
      // Buổi đang chờ Mentor xác nhận. Chỉ đếm những buổi giờ hẹn CHƯA trôi qua:
      // buổi PENDING đã quá giờ thì không còn gì để ai làm nữa, công việc định
      // kỳ sẽ chuyển nó sang EXPIRED theo BR-45. Đếm cả vào đây thì con số chỉ
      // tăng dần và không bao giờ về 0, mất hẳn ý nghĩa "việc cần làm".
      this.prisma.mentoringSession.count({
        where: { status: 'PENDING', startAt: { gt: now } },
      }),
      this.prisma.mentoringSession.findFirst({
        where: { status: 'PENDING', startAt: { gt: now } },
        orderBy: { createdAt: 'asc' },
        select: { createdAt: true },
      }),
      this.prisma.user.findFirst({
        where: { status: 'LOCKED' },
        orderBy: { lockedAt: 'asc' },
        select: { lockedAt: true },
      }),
      this.prisma.mentorProfile.findFirst({
        where: { status: 'SUSPENDED' },
        orderBy: { statusChangedAt: 'asc' },
        select: { statusChangedAt: true },
      }),
      this.prisma.review.findFirst({
        where: { isHidden: true },
        orderBy: { hiddenAt: 'asc' },
        select: { hiddenAt: true },
      }),
      this.countLateCancels(now),
    ]);

    const byStatus = (
      rows: { status: string; _count: number }[],
    ): Record<string, number> =>
      Object.fromEntries(rows.map((r) => [r.status, r._count]));

    const todo: AdminTodoItemDto[] = [
      {
        key: 'pendingApplications',
        label: 'Đơn đăng ký Mentor chờ xét',
        count: pendingApplications,
        // Không kèm bộ lọc: A-04 chia theo tab và tab đầu đã là "Chờ xét", nên
        // đường dẫn trần đã mở đúng chỗ. Thêm `?status=PENDING` vào đây sẽ thành
        // một tham số màn hình đó không đọc, gây hiểu sai cho người đọc sau.
        href: '/admin/applications',
        oldestAt: oldestPendingApplication?.submittedAt.toISOString() ?? null,
      },
      {
        key: 'pendingSessions',
        label: 'Buổi hẹn chờ Mentor xác nhận',
        count: pendingSessions,
        href: '/admin/sessions?status=PENDING',
        oldestAt: oldestPendingSession?.createdAt.toISOString() ?? null,
      },
      {
        key: 'lockedUsers',
        label: 'Tài khoản đang bị khóa',
        count: userLocked,
        href: '/admin/users?status=LOCKED',
        oldestAt: lockedUsersOldest?.lockedAt?.toISOString() ?? null,
      },
      {
        key: 'suspendedMentors',
        label: 'Mentor đang bị tạm ngưng',
        count: byStatus(mentorsGrouped).SUSPENDED ?? 0,
        href: '/admin/mentors?status=SUSPENDED',
        oldestAt:
          suspendedMentorsOldest?.statusChangedAt?.toISOString() ?? null,
      },
      {
        key: 'hiddenReviews',
        label: 'Đánh giá đang bị ẩn',
        count: reviewHidden,
        // `hidden=hidden` chứ không phải `isHidden=true`: tham số phải trùng
        // tên bộ lọc của A-05, vì màn hình đó đọc thẳng query string
        href: '/admin/reviews?hidden=hidden',
        oldestAt: hiddenReviewsOldest?.hiddenAt?.toISOString() ?? null,
      },
    ];

    return {
      generatedAt: now.toISOString(),
      todo,
      lateCancelWarnings: lateCancels,
      lateCancelThreshold: CANCEL_WARNING_THRESHOLD,
      lateCancelWindowDays: CANCEL_WINDOW_DAYS,
      users: {
        total: userTotal,
        // Chỉ có hai trạng thái tài khoản (ACTIVE, LOCKED) nên suy ra được, khỏi
        // thêm một lượt đếm nữa
        active: userTotal - userLocked,
        locked: userLocked,
        newLast7Days: userNew,
        byRole: Object.fromEntries(rolesGrouped.map((r) => [r.role, r._count])),
      },
      mentors: { byStatus: byStatus(mentorsGrouped) },
      sessions: {
        byStatus: byStatus(sessionsGrouped),
        upcomingNext7Days: upcoming,
        completedLast30Days: completedRecent,
      },
      reviews: {
        total: reviewTotal,
        visible: reviewTotal - reviewHidden,
        hidden: reviewHidden,
      },
    };
  }

  /**
   * BR-51 · Người dùng đã đạt ngưỡng hủy muộn trong 30 ngày gần nhất.
   *
   * Lọc theo ngưỡng ở tầng JavaScript chứ không bằng `having` của database. Số
   * người từng hủy muộn trong một cửa sổ 30 ngày luôn nhỏ, nên lọc ở đâu cũng
   * như nhau về hiệu năng, mà cách này thì điều kiện ngưỡng nằm cùng chỗ với
   * hằng số định nghĩa nó — đọc một lần là thấy đủ.
   *
   * Dùng chung `cancelWindowStart` và `CANCEL_WARNING_THRESHOLD` với A-02. Khai
   * lại ở đây thì sớm muộn hai màn hình đếm theo hai cửa sổ khác nhau, và lúc đó
   * cùng một người sẽ có cảnh báo ở màn hình này mà không có ở màn hình kia.
   */
  private async countLateCancels(
    now: Date,
  ): Promise<AdminLateCancelWarningDto[]> {
    const grouped = await this.prisma.mentoringSession.groupBy({
      by: ['cancelledByUserId'],
      where: {
        cancelledByUserId: { not: null },
        isLateCancel: true,
        cancelledAt: { gte: cancelWindowStart(now) },
      },
      _count: { _all: true },
      _max: { cancelledAt: true },
    });

    const reached = grouped.filter(
      (g) =>
        g.cancelledByUserId !== null &&
        g._count._all >= CANCEL_WARNING_THRESHOLD,
    );

    if (reached.length === 0) return [];

    const users = await this.prisma.user.findMany({
      where: { id: { in: reached.map((g) => g.cancelledByUserId!) } },
      select: { id: true, fullName: true },
    });
    const nameById = new Map(users.map((u) => [u.id, u.fullName]));

    return (
      reached
        .map((g) => ({
          userId: g.cancelledByUserId!,
          fullName: nameById.get(g.cancelledByUserId!) ?? 'Không rõ',
          lateCancelCount: g._count._all,
          // `_max.cancelledAt` không thể null ở đây: mọi dòng trong nhóm đều đã
          // qua điều kiện `cancelledAt >= mốc đầu cửa sổ`
          lastCancelledAt: (g._max.cancelledAt ?? now).toISOString(),
        }))
        // Nhiều lượt nhất lên trước — đó là người cần xem xét sớm nhất
        .sort((a, b) => b.lateCancelCount - a.lateCancelCount)
    );
  }
}
