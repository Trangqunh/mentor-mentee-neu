import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ReviewsService } from '../reviews/reviews.service';
import {
  ADMIN_PAGE_SIZE,
  type AdminReasonDto,
  type AdminReviewDto,
  type AdminReviewListDto,
  type ListReviewsQueryDto,
} from './dto/admin.dto';

const REVIEW_SELECT = {
  id: true,
  rating: true,
  comment: true,
  createdAt: true,
  isHidden: true,
  hiddenAt: true,
  hiddenReason: true,
  hiddenBy: { select: { fullName: true } },
  mentorId: true,
  mentor: { select: { fullName: true } },
  mentee: { select: { fullName: true } },
  session: { select: { id: true, topicText: true } },
} satisfies Prisma.ReviewSelect;

type ReviewRow = Prisma.ReviewGetPayload<{ select: typeof REVIEW_SELECT }>;

/**
 * A-05 · Quản lý đánh giá (M-15).
 *
 * Admin chỉ ẨN hoặc HIỆN LẠI, không sửa nội dung nhận xét, không đổi số sao,
 * không xóa cứng (QĐ-12, BR-73). Ẩn mềm là có chủ đích: giữ được bản gốc để đối
 * chiếu nếu có tranh chấp, và chủ đánh giá vẫn thấy đánh giá của mình kèm nhãn
 * đã bị ẩn (BR-61).
 *
 * Mỗi lần ẩn hoặc hiện lại đều gọi lại đúng hàm tính điểm của module đánh giá,
 * trong cùng giao dịch (BR-62). Không tự viết lại phép tính ở đây: hai chỗ tính
 * điểm là hai chỗ có thể lệch nhau.
 */
@Injectable()
export class AdminReviewsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reviews: ReviewsService,
  ) {}

  async list(query: ListReviewsQueryDto): Promise<AdminReviewListDto> {
    const page = query.page ?? 1;
    const where: Prisma.ReviewWhereInput = {};

    if (query.rating !== undefined) where.rating = query.rating;
    if (query.isHidden !== undefined) where.isHidden = query.isHidden;
    if (query.mentorId) where.mentorId = query.mentorId;

    const [rows, total, hiddenCount] = await Promise.all([
      this.prisma.review.findMany({
        where,
        select: REVIEW_SELECT,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * ADMIN_PAGE_SIZE,
        take: ADMIN_PAGE_SIZE,
      }),
      this.prisma.review.count({ where }),
      this.prisma.review.count({ where: { isHidden: true } }),
    ]);

    return {
      items: rows.map((row) => this.toDto(row)),
      total,
      page,
      pageSize: ADMIN_PAGE_SIZE,
      totalPages: Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE)),
      hiddenCount,
    };
  }

  /** BR-61, BR-62 · Ẩn đánh giá và tính lại điểm Mentor trong cùng giao dịch */
  async hide(
    adminId: string,
    reviewId: string,
    dto: AdminReasonDto,
  ): Promise<AdminReviewDto> {
    const existing = await this.requireReview(reviewId);

    if (existing.isHidden) {
      throw new ConflictException('Đánh giá này đã bị ẩn trước đó.');
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.review.update({
        where: { id: reviewId },
        data: {
          isHidden: true,
          hiddenAt: new Date(),
          hiddenById: adminId,
          hiddenReason: dto.reason,
        },
        select: REVIEW_SELECT,
      });

      // Điểm Mentor phải đổi ngay trong cùng giao dịch: ẩn xong mà điểm chưa
      // tính lại thì đánh giá bị ẩn vẫn đang kéo điểm của Mentor
      await this.reviews.recalculate(tx, existing.mentorId);

      return this.toDto(updated);
    });
  }

  /** Hiện lại đánh giá đã bị ẩn, và tính lại điểm */
  async unhide(reviewId: string): Promise<AdminReviewDto> {
    const existing = await this.requireReview(reviewId);

    if (!existing.isHidden) {
      throw new ConflictException('Đánh giá này đang hiện bình thường.');
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.review.update({
        where: { id: reviewId },
        data: {
          isHidden: false,
          hiddenAt: null,
          hiddenById: null,
          hiddenReason: null,
        },
        select: REVIEW_SELECT,
      });

      await this.reviews.recalculate(tx, existing.mentorId);

      return this.toDto(updated);
    });
  }

  private async requireReview(reviewId: string) {
    const review = await this.prisma.review.findUnique({
      where: { id: reviewId },
      select: { id: true, mentorId: true, isHidden: true },
    });
    if (!review) throw new NotFoundException('Không tìm thấy đánh giá này.');
    return review;
  }

  private toDto(row: ReviewRow): AdminReviewDto {
    return {
      id: row.id,
      rating: row.rating,
      comment: row.comment,
      createdAt: row.createdAt.toISOString(),
      mentorId: row.mentorId,
      mentorName: row.mentor.fullName,
      menteeName: row.mentee.fullName,
      topicText: row.session.topicText,
      sessionId: row.session.id,
      isHidden: row.isHidden,
      hiddenAt: row.hiddenAt?.toISOString() ?? null,
      hiddenReason: row.hiddenReason,
      hiddenByName: row.hiddenBy?.fullName ?? null,
    };
  }
}
