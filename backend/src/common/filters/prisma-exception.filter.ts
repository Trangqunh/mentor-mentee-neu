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

/**
 * Mã lỗi SQLSTATE của PostgreSQL: 5 ký tự, ví dụ 23P01, 23505, 40P01, 08006.
 *
 * Hai chữ đầu là lớp lỗi — luôn là hai chữ số, trừ lớp `P0` dành cho PL/pgSQL.
 * Điều kiện này QUAN TRỌNG: Prisma cũng dùng mã 5 ký tự cho lỗi của chính nó
 * (`P2039`, `P2002`…), nên một biểu thức rộng như `[0-9A-Z]{5}` sẽ khớp luôn mã
 * của Prisma và làm hàm tìm kiếm dừng ở lớp ngoài, không bao giờ xuống tới mã
 * thật của database nằm bên trong.
 */
const PG_CODE = /^(?:\d{2}|P0)[0-9A-Z]{3}$/;

/**
 * Lấy tên ràng buộc từ nội dung thông báo của PostgreSQL.
 *
 * Cần đến nó vì khi lỗi đi qua Prisma, trường `constraint` riêng biệt thường bị
 * mất, chỉ còn lại câu văn dạng:
 *   conflicting key value violates exclusion constraint "no_overlap_hold"
 */
function constraintFromMessage(
  message: string | undefined,
): string | undefined {
  return message ? /constraint "([^"]+)"/.exec(message)?.[1] : undefined;
}

/**
 * Lấy mã PostgreSQL từ nội dung thông báo của Prisma.
 *
 * Đây là phương án cuối, dùng khi lỗi phát sinh bên trong `$transaction`: lúc đó
 * Prisma không đính kèm đối tượng lỗi gốc của driver, chỉ gói mọi thứ vào câu văn
 *   Database error. Code: `23P01`. Message: `conflicting key value violates …`
 *
 * Đọc chuỗi văn bản là cách kém tin cậy nhất nên chỉ dùng sau khi đã soi hết các
 * thuộc tính có cấu trúc. Nhưng bỏ nó thì mọi vi phạm ràng buộc xảy ra trong giao
 * dịch — tức gần như toàn bộ trường hợp thật — đều rơi xuống lỗi 500.
 */
function pgCodeFromMessage(message: string | undefined): string | undefined {
  return message ? /Code: `?([0-9A-Z]{5})`?/.exec(message)?.[1] : undefined;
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
   * Tìm mã lỗi PostgreSQL bên trong ngoại lệ.
   *
   * Mã này bị bọc khá sâu. Với Prisma 7 dùng driver adapter, một vi phạm ràng
   * buộc EXCLUDE tới dưới dạng:
   *
   *   PrismaClientKnownRequestError
   *     code: 'P2039'                          ← mã riêng của Prisma
   *     meta.driverAdapterError.cause.code      ← '23P01', mã thật của PostgreSQL
   *
   * Nên không thể chỉ đọc `error.code`, cũng không thể chỉ đi theo chuỗi `cause`.
   * Hàm này duyệt qua các khóa lồng đã biết cho tới khi thấy một mã 5 ký tự.
   *
   * Vì sao phải làm cho đúng: ràng buộc `no_overlap_hold` và `no_overlap_mentor`
   * là LỚP BẢO VỆ CUỐI của BR-36 và BR-37. Đọc sai chỗ thì hai mentee bấm cùng
   * lúc sẽ nhận lỗi 500 kèm "Có lỗi xảy ra ở hệ thống", trong khi database đã
   * chặn trùng giờ hoàn toàn đúng — người dùng tưởng hệ thống hỏng, còn log thì
   * đầy vết ngoại lệ không đáng có.
   */
  private extractPgError(exception: unknown): PgError | null {
    // Các khóa mà lỗi gốc có thể nằm bên trong, theo thứ tự thường gặp
    const NESTED_KEYS = ['cause', 'meta', 'driverAdapterError'] as const;

    const visit = (node: unknown, depth: number): PgError | null => {
      if (!node || typeof node !== 'object' || depth > 6) return null;

      const candidate = node as PgError & Record<string, unknown>;

      if (typeof candidate.code === 'string' && PG_CODE.test(candidate.code)) {
        return {
          code: candidate.code,
          constraint:
            candidate.constraint ?? constraintFromMessage(candidate.message),
          detail: candidate.detail,
          message: candidate.message,
        };
      }

      // Prisma báo vi phạm khóa duy nhất bằng mã riêng P2002 kèm `meta.target`,
      // không kèm mã PostgreSQL. Đổi về 23505 để dùng chung nhánh xử lý.
      if (candidate.code === 'P2002') {
        const target = (candidate.meta as { target?: unknown } | undefined)
          ?.target;
        return {
          code: '23505',
          constraint: Array.isArray(target)
            ? target.join('_')
            : typeof target === 'string'
              ? target
              : undefined,
          message: candidate.message,
        };
      }

      for (const key of NESTED_KEYS) {
        const found = visit(candidate[key], depth + 1);
        if (found) return found;
      }

      return null;
    };

    const structured = visit(exception, 0);
    if (structured) return structured;

    // Không thấy trong thuộc tính nào thì thử đọc từ nội dung thông báo
    const message =
      exception instanceof Error ? exception.message : String(exception);
    const code = pgCodeFromMessage(message);

    return code
      ? { code, constraint: constraintFromMessage(message), message }
      : null;
  }
}
