import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { formatVnDateTime } from '../sessions/session-rules';
import {
  ADMIN_PAGE_SIZE,
  type AdminReasonDto,
  type AdminSessionDto,
  type AdminSessionListDto,
  type ListAdminSessionsQueryDto,
} from './dto/admin.dto';

/** Trạng thái mà Admin còn hủy được (BR-72) */
const CANCELLABLE = ['PENDING', 'CONFIRMED'] as const;

const SESSION_SELECT = {
  id: true,
  status: true,
  topicText: true,
  startAt: true,
  endAt: true,
  durationMinutes: true,
  mode: true,
  mentorId: true,
  menteeId: true,
  cancelReason: true,
  cancelledByRole: true,
  rejectReason: true,
  noShowReason: true,
  createdAt: true,
  mentor: { select: { fullName: true } },
  mentee: { select: { fullName: true } },
} satisfies Prisma.MentoringSessionSelect;

type SessionRow = Prisma.MentoringSessionGetPayload<{
  select: typeof SESSION_SELECT;
}>;

/**
 * A-06 · Theo dõi buổi mentoring (M-15).
 *
 * Admin xem được toàn bộ buổi hẹn trên hệ thống và chỉ có MỘT hành động: hủy khi
 * có vi phạm (BR-72). Không tạo buổi hẹn, không sửa giờ, không đánh dấu hoàn
 * thành hộ, không đánh giá hộ — theo QĐ-12.
 *
 * Khác với hai bên tự hủy: Admin KHÔNG bị điều kiện còn 24 giờ (BR-72). Vi phạm
 * có thể bị phát hiện sát giờ hẹn, mà lúc đó mới là lúc cần hủy nhất.
 *
 * Ghi chú về quyền riêng tư: danh sách này KHÔNG trả về mục tiêu, nội dung cần hỗ
 * trợ hay lời nhắn của Mentee. Admin cần biết buổi hẹn có tồn tại và ở trạng thái
 * nào để theo dõi hoạt động, không cần đọc nội dung riêng giữa hai người.
 */
@Injectable()
export class AdminSessionsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: ListAdminSessionsQueryDto): Promise<AdminSessionListDto> {
    const page = query.page ?? 1;
    const where: Prisma.MentoringSessionWhereInput = {};

    if (query.status) where.status = query.status;
    if (query.mentorId) where.mentorId = query.mentorId;

    // Khoảng ngày theo giờ Việt Nam. Cộng thêm một ngày cho mốc cuối để bao trọn
    // ngày đó, thay vì cắt ở 00:00.
    if (query.from || query.to) {
      where.startAt = {};
      if (query.from)
        where.startAt.gte = new Date(`${query.from}T00:00:00+07:00`);
      if (query.to) where.startAt.lte = new Date(`${query.to}T23:59:59+07:00`);
    }

    const [rows, total, grouped] = await Promise.all([
      this.prisma.mentoringSession.findMany({
        where,
        select: SESSION_SELECT,
        orderBy: { startAt: 'desc' },
        skip: (page - 1) * ADMIN_PAGE_SIZE,
        take: ADMIN_PAGE_SIZE,
      }),
      this.prisma.mentoringSession.count({ where }),
      // Đếm theo trạng thái trên TOÀN hệ thống, không theo bộ lọc: đây là số để
      // Admin nắm tình hình chung, đổi theo bộ lọc thì mất ý nghĩa
      this.prisma.mentoringSession.groupBy({ by: ['status'], _count: true }),
    ]);

    const now = new Date();

    return {
      items: rows.map((row) => this.toDto(row, now)),
      total,
      page,
      pageSize: ADMIN_PAGE_SIZE,
      totalPages: Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE)),
      countByStatus: Object.fromEntries(
        grouped.map((g) => [g.status, g._count]),
      ),
    };
  }

  /**
   * BR-72 · Admin hủy buổi hẹn khi có vi phạm.
   *
   * Bắt buộc nêu lý do, không áp điều kiện 24 giờ, và thông báo cho CẢ HAI bên —
   * khác hai bên tự hủy, lúc đó chỉ bên còn lại cần biết vì bên hủy đã biết rồi.
   */
  async cancel(
    adminId: string,
    id: string,
    dto: AdminReasonDto,
  ): Promise<AdminSessionDto> {
    const session = await this.prisma.mentoringSession.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
        startAt: true,
        mentorId: true,
        menteeId: true,
      },
    });

    if (!session) throw new NotFoundException('Không tìm thấy buổi hẹn này.');

    if (!CANCELLABLE.includes(session.status as (typeof CANCELLABLE)[number])) {
      throw new ConflictException(
        'Chỉ hủy được buổi đang chờ xác nhận hoặc đã xác nhận. Buổi này đã kết thúc hoặc đã bị hủy.',
      );
    }

    const now = new Date();

    const updated = await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.mentoringSession.updateMany({
        where: { id, status: { in: [...CANCELLABLE] } },
        data: {
          status: 'CANCELLED',
          cancelledAt: now,
          cancelledByUserId: adminId,
          cancelledByRole: 'ADMIN',
          cancelReason: dto.reason,
        },
      });

      if (count === 0) {
        throw new ConflictException(
          'Buổi hẹn này vừa đổi trạng thái. Bạn tải lại giúp mình nhé.',
        );
      }

      const body =
        `Buổi lúc ${formatVnDateTime(session.startAt)} đã bị Quản trị viên hủy. ` +
        `Lý do: ${dto.reason}`;

      await tx.notification.createMany({
        data: [session.mentorId, session.menteeId].map((userId) => ({
          userId,
          type: 'SESSION_CANCELLED' as const,
          title: 'Buổi mentoring đã bị hủy',
          body,
          linkUrl: `/me/sessions/${id}`,
          payload: { sessionId: id },
        })),
      });

      return tx.mentoringSession.findUniqueOrThrow({
        where: { id },
        select: SESSION_SELECT,
      });
    });

    return this.toDto(updated, now);
  }

  private toDto(row: SessionRow, now: Date): AdminSessionDto {
    return {
      id: row.id,
      status: row.status,
      topicText: row.topicText,
      startAt: row.startAt.toISOString(),
      endAt: row.endAt.toISOString(),
      durationMinutes: row.durationMinutes,
      mode: row.mode,
      mentorId: row.mentorId,
      mentorName: row.mentor.fullName,
      menteeId: row.menteeId,
      menteeName: row.mentee.fullName,
      cancelReason: row.cancelReason,
      cancelledByRole: row.cancelledByRole,
      rejectReason: row.rejectReason,
      noShowReason: row.noShowReason,
      // BR-72 · Không có điều kiện 24 giờ, chỉ cần buổi chưa kết thúc
      canCancel:
        CANCELLABLE.includes(row.status as (typeof CANCELLABLE)[number]) &&
        row.endAt.getTime() > now.getTime(),
      createdAt: row.createdAt.toISOString(),
    };
  }
}
