import { ArgumentsHost, ConflictException, HttpStatus } from '@nestjs/common';
import { PrismaExceptionFilter } from './prisma-exception.filter';

/**
 * Bài kiểm thử này ghim lại ĐÚNG hình dạng ngoại lệ mà Prisma 7 ném ra khi
 * database từ chối một bản ghi.
 *
 * Vì sao cần: ràng buộc EXCLUDE là lớp bảo vệ cuối của BR-36 và BR-37. Nếu bộ
 * dịch lỗi đọc sai chỗ, hai mentee bấm cùng lúc sẽ nhận lỗi 500 kèm câu "Có lỗi
 * xảy ra ở hệ thống" — người dùng tưởng hệ thống hỏng, trong khi database đang
 * chặn trùng giờ hoàn toàn đúng.
 *
 * Lỗi đó đã từng xảy ra thật và rất khó phát hiện, vì các phép kiểm tra tuần tự
 * bị chặn sớm hơn ở tầng ứng dụng nên không bao giờ chạm tới ràng buộc. Chỉ khi
 * hai yêu cầu đi song song mới lộ ra. Bài kiểm thử này thay thế việc phải dựng
 * lại tình huống tranh chấp đó.
 */
describe('PrismaExceptionFilter', () => {
  let filter: PrismaExceptionFilter;
  let status: number | undefined;
  let payload: unknown;

  const host = {
    switchToHttp: () => ({
      getResponse: () => ({
        status(code: number) {
          status = code;
          return {
            json(body: unknown) {
              payload = body;
            },
          };
        },
      }),
    }),
  } as unknown as ArgumentsHost;

  beforeEach(() => {
    filter = new PrismaExceptionFilter();
    status = undefined;
    payload = undefined;
    // Filter ghi log ở nhánh lỗi chưa xử lý — tắt đi cho kết quả chạy test gọn
    jest.spyOn(filter['logger'], 'warn').mockImplementation(() => undefined);
    jest.spyOn(filter['logger'], 'error').mockImplementation(() => undefined);
  });

  const message = (code: string, constraint: string) =>
    'Invalid `tx.slotHold.create()` invocation\n' +
    `Database error. Code: \`${code}\`. ` +
    `Message: \`conflicting key value violates exclusion constraint "${constraint}"\``;

  /** Hình dạng thật khi lỗi phát sinh NGOÀI giao dịch: có driverAdapterError */
  const withDriverAdapterError = (code: string, constraint: string) =>
    Object.assign(new Error(message(code, constraint)), {
      name: 'PrismaClientKnownRequestError',
      // Mã riêng của Prisma, KHÔNG phải mã của PostgreSQL
      code: 'P2039',
      meta: {
        modelName: 'SlotHold',
        driverAdapterError: {
          name: 'DriverAdapterError',
          cause: {
            kind: 'postgres',
            code,
            originalCode: code,
            severity: 'ERROR',
            message: `conflicting key value violates exclusion constraint "${constraint}"`,
          },
        },
      },
    });

  /** Hình dạng thật khi lỗi phát sinh TRONG giao dịch: chỉ còn nội dung văn bản */
  const messageOnly = (code: string, constraint: string) =>
    Object.assign(new Error(message(code, constraint)), {
      name: 'PrismaClientKnownRequestError',
      code: 'P2039',
      meta: { modelName: 'SlotHold' },
    });

  describe('vi phạm ràng buộc EXCLUDE trả về 409 kèm câu giải thích', () => {
    it('đọc được mã lồng trong meta.driverAdapterError.cause', () => {
      filter.catch(withDriverAdapterError('23P01', 'no_overlap_hold'), host);

      expect(status).toBe(HttpStatus.CONFLICT);
      expect(payload).toMatchObject({
        message: 'Giờ này vừa có người chọn, bạn chọn giúp giờ khác nhé.',
      });
    });

    it('đọc được mã từ nội dung thông báo khi lỗi xảy ra trong giao dịch', () => {
      filter.catch(messageOnly('23P01', 'no_overlap_mentor'), host);

      expect(status).toBe(HttpStatus.CONFLICT);
      expect(payload).toMatchObject({
        message: 'Giờ này vừa có người đặt, bạn chọn giúp giờ khác nhé.',
      });
    });

    it('nhận ra ràng buộc chồng giờ của mentee (BR-37)', () => {
      filter.catch(messageOnly('23P01', 'no_overlap_mentee'), host);

      expect(status).toBe(HttpStatus.CONFLICT);
      expect(payload).toMatchObject({
        message: 'Bạn đã có lịch hẹn khác vào giờ này.',
      });
    });
  });

  it('KHÔNG nhầm mã riêng của Prisma là mã PostgreSQL', () => {
    // P2025 khớp dạng "5 ký tự chữ và số" nhưng là mã của Prisma, không phải
    // SQLSTATE. Nhầm hai loại này chính là nguyên nhân của lỗi cũ.
    const notFound = Object.assign(new Error('Bản ghi không tồn tại'), {
      name: 'PrismaClientKnownRequestError',
      code: 'P2025',
      meta: {},
    });

    filter.catch(notFound, host);

    expect(status).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
  });

  it('đổi P2002 của Prisma thành lỗi trùng khóa duy nhất', () => {
    const duplicate = Object.assign(new Error('Unique constraint failed'), {
      name: 'PrismaClientKnownRequestError',
      code: 'P2002',
      meta: { target: ['session_id'] },
    });

    filter.catch(duplicate, host);

    expect(status).toBe(HttpStatus.CONFLICT);
  });

  it('vi phạm CHECK trả về 400 nhưng không tiết lộ chi tiết', () => {
    filter.catch(messageOnly('23514', 'valid_hold_range'), host);

    expect(status).toBe(HttpStatus.BAD_REQUEST);
    expect(payload).toMatchObject({ message: 'Dữ liệu không hợp lệ.' });
  });

  it('để nguyên ngoại lệ HTTP do tầng nghiệp vụ chủ động ném ra', () => {
    filter.catch(new ConflictException('Đã hết thời gian giữ chỗ'), host);

    expect(status).toBe(HttpStatus.CONFLICT);
    expect(payload).toMatchObject({ message: 'Đã hết thời gian giữ chỗ' });
  });

  it('lỗi lạ thì trả 500 với thông báo chung', () => {
    filter.catch(new Error('mất kết nối'), host);

    expect(status).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(payload).toMatchObject({
      message: 'Có lỗi xảy ra ở hệ thống. Vui lòng thử lại.',
    });
  });
});
