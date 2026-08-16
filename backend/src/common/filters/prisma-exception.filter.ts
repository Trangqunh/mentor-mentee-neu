import {
  ArgumentsHost,
  Catch,
  ConflictException,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';

/**
 * Chuyển mã lỗi của PostgreSQL thành phản hồi HTTP dễ hiểu.
 *
 * Xem bảng mã lỗi ở mục 9.2 của docs/03-thiet-ke-du-lieu.md:
 *   23P01  vi phạm EXCLUDE — chồng lấn khung giờ (BR-36, BR-37)
 *   23505  vi phạm khóa duy nhất
 *   23514  vi phạm CHECK — lỗi lập trình, không để người dùng thấy chi tiết
 *
 * Không có filter này thì hai mentee đặt trùng giờ sẽ nhận lỗi 500, còn log
 * server thì đầy vết ngoại lệ trong khi thực chất hệ thống đang chạy đúng.
 */
interface PgError {
  code?: string;
  constraint?: string;
  detail?: string;
  message?: string;
}

/** Thông báo tương ứng với từng ràng buộc, theo tên ràng buộc trong migration */
const CONSTRAINT_MESSAGES: Record<string, string> = {
  // EXCLUDE
  no_overlap_mentor: 'Giờ này vừa có người đặt, bạn chọn giúp giờ khác nhé.',
  no_overlap_mentee: 'Bạn đã có lịch hẹn khác vào giờ này.',
  no_overlap_hold: 'Giờ này vừa có người chọn, bạn chọn giúp giờ khác nhé.',

  // UNIQUE
  users_email_key: 'Email hoặc mật khẩu không hợp lệ.',
  users_email_lower_key: 'Email hoặc mật khẩu không hợp lệ.',
  // BR-36b · Tên do Prisma sinh cho `@unique` trên `mentee_id`
  slot_holds_mentee_id_key:
    'Bạn đang giữ một khung giờ khác. Hãy hoàn tất hoặc bỏ trước.',
  one_pending_application_per_user:
    'Bạn đã có một đơn đăng ký Mentor đang chờ xét.',
  reviews_session_id_key: 'Buổi mentoring này đã được đánh giá.',
};

@Catch()
export class PrismaExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(PrismaExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();

    // Ngoại lệ HTTP thông thường thì để Nest xử lý như bình thường
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      response.status(status).json(exception.getResponse());
      return;
    }

    const pg = this.extractPgError(exception);

    if (pg?.code === '23P01' || pg?.code === '23505') {
      const message =
        (pg.constraint && CONSTRAINT_MESSAGES[pg.constraint]) ??
        'Dữ liệu bị trùng với bản ghi đã có.';
      const conflict = new ConflictException(message);
      this.logger.warn(
        `${pg.code} · ràng buộc ${pg.constraint ?? '(không rõ)'} · ${message}`,
      );
      response.status(HttpStatus.CONFLICT).json(conflict.getResponse());
      return;
    }

    if (pg?.code === '23514') {
      // Vi phạm CHECK là lỗi lập trình hoặc thiếu kiểm tra ở tầng DTO.
      // Ghi log đầy đủ để sửa, nhưng không tiết lộ chi tiết cho người dùng.
      this.logger.error(
        `23514 · vi phạm CHECK ${pg.constraint ?? '(không rõ)'} · ${pg.detail ?? pg.message ?? ''}`,
      );
      response.status(HttpStatus.BAD_REQUEST).json({
        statusCode: HttpStatus.BAD_REQUEST,
        message: 'Dữ liệu không hợp lệ.',
      });
      return;
    }

    this.logger.error(
      'Lỗi chưa được xử lý',
      exception instanceof Error ? exception.stack : String(exception),
    );
    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Có lỗi xảy ra ở hệ thống. Vui lòng thử lại.',
    });
  }

  /**
   * Prisma bọc lỗi của driver nhiều lớp, mã lỗi PostgreSQL có thể nằm ở chính
   * exception hoặc ở thuộc tính `cause` bên trong.
   */
  private extractPgError(exception: unknown): PgError | null {
    let current: unknown = exception;

    for (let depth = 0; depth < 5 && current; depth += 1) {
      const candidate = current as PgError & { cause?: unknown };
      if (
        typeof candidate.code === 'string' &&
        /^\d{5}$/.test(candidate.code)
      ) {
        return candidate;
      }
      current = candidate.cause;
    }

    return null;
  }
}
