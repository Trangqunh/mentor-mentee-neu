import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type {
  MentorRatingDto,
  MyReviewDto,
  ReviewResultDto,
  SaveReviewDto,
} from './dto/review.dto';
import {
  MIN_REVIEWS_TO_PUBLISH_RATING,
  REVIEW_EDIT_HOURS,
  canEditReview,
  reviewEditableUntil,
} from './review-rules';

type ReviewRow = {
  id: string;
  rating: number;
  comment: string | null;
  editableUntil: Date;
  isHidden: boolean;
  createdAt: Date;
  updatedAt: Date;
};

/** Các cột cần lấy cho đánh giá của chính người dùng */
export const MY_REVIEW_SELECT = {
  id: true,
  rating: true,
  comment: true,
  editableUntil: true,
  isHidden: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.ReviewSelect;

/**
 * Đánh giá Mentor (M-13, UC-24).
 *
 * ĐIỂM CỐT LÕI CỦA MODULE NÀY LÀ {@link recalculate}. Mỗi lần thêm, sửa, ẩn hay
 * hiện lại một đánh giá đều phải tính lại điểm của Mentor **trong cùng giao
 * dịch** (BR-62). Cộng dồn tay kiểu "điểm mới = (điểm cũ × số cũ + sao) / số mới"
 * thì chỉ cần một lượt ghi lỗi giữa đường là số liệu lệch mãi mà không ai biết —
 * tính lại từ bảng `reviews` thì sai lệch không thể tích lũy.
 *
 * Service này được xuất ra ngoài module để khu vực quản trị (M-15) gọi lại đúng
 * hàm tính này khi Admin ẩn hoặc hiện lại một đánh giá.
 */
@Injectable()
export class ReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * BR-57, BR-58, BR-59 · Mentee gửi đánh giá cho một buổi đã hoàn thành.
   */
  async create(
    userId: string,
    sessionId: string,
    dto: SaveReviewDto,
  ): Promise<ReviewResultDto> {
    const session = await this.prisma.mentoringSession.findUnique({
      where: { id: sessionId },
      select: {
        id: true,
        mentorId: true,
        menteeId: true,
        status: true,
        review: { select: { id: true } },
      },
    });

    // Không phân biệt "không tồn tại" với "không phải buổi của bạn"
    if (!session || session.menteeId !== userId) {
      // Mentor bấm vào cũng rơi vào đây: BR-63 nói rõ Mentor không đánh giá Mentee
      throw new NotFoundException('Không tìm thấy buổi hẹn này.');
    }

    // BR-57 · Chỉ buổi đã hoàn thành. Buổi NO_SHOW không được đánh giá (BR-54)
    if (session.status !== 'COMPLETED') {
      throw new BadRequestException(this.explainNotReviewable(session.status));
    }

    // BR-58 · Mỗi buổi tối đa một đánh giá. Ràng buộc UNIQUE trên `session_id`
    // là lớp bảo đảm cuối, còn kiểm ở đây để câu trả lời dễ hiểu hơn.
    if (session.review) {
      throw new ConflictException(
        'Bạn đã đánh giá buổi này rồi. Hãy dùng chức năng sửa đánh giá.',
      );
    }

    const now = new Date();

    return this.prisma.$transaction(async (tx) => {
      const review = await tx.review.create({
        data: {
          sessionId,
          mentorId: session.mentorId,
          menteeId: userId,
          rating: dto.rating,
          comment: dto.comment ?? null,
          // BR-60 · Tính từ lúc GỬI, không phải lúc sửa
          editableUntil: reviewEditableUntil(now),
        },
        select: MY_REVIEW_SELECT,
      });

      const mentorRating = await this.recalculate(tx, session.mentorId);

      // Không sinh thông báo cho Mentor, có chủ đích: mục 8 của tài liệu nghiệp
      // vụ ghi rõ việc gửi đánh giá được gộp vào N-06 (thông báo buổi hoàn thành)
      // chứ không thông báo riêng.
      return { review: this.toDto(review, now), mentorRating };
    });
  }

  /** BR-60 · Sửa đánh giá trong 24 giờ kể từ khi gửi */
  async update(
    userId: string,
    reviewId: string,
    dto: SaveReviewDto,
  ): Promise<ReviewResultDto> {
    const existing = await this.prisma.review.findUnique({
      where: { id: reviewId },
      select: { id: true, menteeId: true, mentorId: true, editableUntil: true },
    });

    if (!existing) throw new NotFoundException('Không tìm thấy đánh giá này.');

    if (existing.menteeId !== userId) {
      throw new ForbiddenException('Bạn chỉ sửa được đánh giá của chính mình.');
    }

    const now = new Date();
    if (!canEditReview(existing.editableUntil, now)) {
      throw new ConflictException(
        `Đã quá ${REVIEW_EDIT_HOURS} giờ kể từ khi gửi nên đánh giá này không ` +
          `sửa được nữa. Nếu có gì cần trao đổi, bạn nhắn trực tiếp cho Mentor nhé.`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const review = await tx.review.update({
        where: { id: reviewId },
        data: {
          rating: dto.rating,
          comment: dto.comment ?? null,
          // Cố ý KHÔNG gia hạn `editableUntil`: 24 giờ tính từ lần gửi đầu, nếu
          // không thì sửa liên tục sẽ mở cửa sổ sửa mãi mãi
        },
        select: MY_REVIEW_SELECT,
      });

      const mentorRating = await this.recalculate(tx, existing.mentorId);

      return { review: this.toDto(review, now), mentorRating };
    });
  }

  /**
   * BR-62, BR-23 · Tính lại điểm của Mentor từ bảng `reviews`.
   *
   * Nhận `tx` chứ không dùng `this.prisma` để bắt buộc chạy trong giao dịch của
   * bên gọi. Ghi đánh giá và cập nhật điểm phải cùng thành công hoặc cùng thất
   * bại, không được có trạng thái giữa.
   *
   * Hai bất biến của hai cột, theo chú thích trong `schema.prisma`:
   *   `ratingCount` luôn là số đánh giá không bị ẩn, kể cả khi bằng 0.
   *   `ratingAvg`   là ĐIỂM ĐÃ CÔNG BỐ — để NULL khi chưa đủ số đánh giá, nhờ
   *                 vậy việc sắp xếp theo điểm ở tầng database tự xếp mentor
   *                 chưa đủ đánh giá xuống cuối.
   */
  async recalculate(
    tx: Prisma.TransactionClient,
    mentorId: string,
  ): Promise<MentorRatingDto> {
    // BR-61 · Chỉ tính đánh giá không bị ẩn
    const stats = await tx.review.aggregate({
      where: { mentorId, isHidden: false },
      _avg: { rating: true },
      _count: true,
    });

    const ratingCount = stats._count;
    const rawAvg = stats._avg.rating;

    const ratingAvg =
      ratingCount >= MIN_REVIEWS_TO_PUBLISH_RATING && rawAvg !== null
        ? Math.round(Number(rawAvg) * 100) / 100
        : null;

    await tx.mentorProfile.updateMany({
      where: { userId: mentorId },
      data: { ratingAvg, ratingCount },
    });

    return { ratingAvg, ratingCount };
  }

  /** Câu trả lời cho ngoại lệ E1 của UC-24 và các trạng thái khác */
  private explainNotReviewable(status: string): string {
    switch (status) {
      case 'NO_SHOW':
        // BR-54 · Buổi vắng mặt không được đánh giá
        return 'Buổi này được ghi nhận là vắng mặt nên không đánh giá được.';
      case 'CANCELLED':
        return 'Buổi này đã bị hủy nên không có gì để đánh giá.';
      case 'REJECTED':
      case 'EXPIRED':
        return 'Buổi này chưa từng diễn ra nên không đánh giá được.';
      default:
        return 'Chỉ đánh giá được sau khi buổi mentoring hoàn thành.';
    }
  }

  private toDto(row: ReviewRow, now: Date): MyReviewDto {
    return {
      id: row.id,
      rating: row.rating,
      comment: row.comment,
      editableUntil: row.editableUntil.toISOString(),
      canEdit: canEditReview(row.editableUntil, now),
      isHidden: row.isHidden,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }
}
