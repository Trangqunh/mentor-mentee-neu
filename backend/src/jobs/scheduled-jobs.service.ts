import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { SessionsService } from '../sessions/sessions.service';

/**
 * Các công việc chạy theo lịch (mục 9 của tài liệu nghiệp vụ).
 *
 * | Mã   | Việc                        | Tần suất | Quy tắc |
 * |------|-----------------------------|----------|---------|
 * | J-01 | Dọn lượt giữ chỗ hết hạn    | 1 phút   | BR-36   |
 * | J-02 | Cho yêu cầu hết hạn         | 15 phút  | BR-45   |
 * | J-03 | ĐÃ CẮT cùng BR-46           | –        | –       |
 * | J-04 | Tự động hoàn thành buổi     | 1 giờ    | BR-53   |
 * | J-05 | Dọn token hết hạn           | 1 ngày   | –       |
 *
 * NGUYÊN TẮC QUAN TRỌNG NHẤT Ở ĐÂY: không công việc nào trong file này là chỗ
 * duy nhất bảo đảm tính đúng đắn.
 *
 *   - J-01 chỉ dọn bản ghi. Mọi phép kiểm tra lượt giữ chỗ đều so với thời điểm
 *     hiện tại (`expires_at > now()`), nên lượt quá hạn mà chưa bị xóa vẫn được
 *     coi là không còn hiệu lực.
 *   - J-02 gọi đúng hàm mà mọi lượt đọc danh sách lịch hẹn cũng gọi. Yêu cầu quá
 *     hạn không bao giờ bấm xác nhận được, dù J-02 có chạy hay không.
 *   - J-04 là ngoại lệ duy nhất cần bàn: BR-53 nói "sau 48 giờ hệ thống tự
 *     chuyển", nên nếu J-04 ngừng chạy thì buổi sẽ nằm ở CONFIRMED lâu hơn dự
 *     kiến. Không sai dữ liệu, chỉ chậm. Mentor vẫn bấm hoàn thành tay được.
 *
 * Nhờ vậy, tắt toàn bộ công việc định kỳ thì hệ thống vẫn cho kết quả đúng, chỉ
 * kém kịp thời. Đặt tính đúng đắn vào một tiến trình chạy nền là mạo hiểm: nó
 * chết một buổi là dữ liệu sai một buổi mà không ai biết.
 *
 * Mọi công việc đều AN TOÀN KHI CHẠY LẠI: câu lệnh ghi luôn kèm điều kiện trạng
 * thái, nên chạy hai lần không sinh tác dụng phụ.
 */
@Injectable()
export class ScheduledJobsService {
  private readonly logger = new Logger('CongViecDinhKy');

  constructor(
    private readonly prisma: PrismaService,
    private readonly sessions: SessionsService,
  ) {}

  /** J-01 · Dọn lượt giữ chỗ đã quá 10 phút (BR-36) */
  @Cron(CronExpression.EVERY_MINUTE, { name: 'J-01' })
  async cleanExpiredHolds(): Promise<void> {
    const { count } = await this.prisma.slotHold.deleteMany({
      where: { expiresAt: { lte: new Date() } },
    });

    // Chỉ ghi log khi có việc thật. Công việc này chạy mỗi phút nên ghi log mọi
    // lượt sẽ nhấn chìm những dòng log đáng đọc.
    if (count > 0) this.logger.log(`J-01 đã dọn ${count} lượt giữ chỗ hết hạn`);
  }

  /** J-02 · Cho yêu cầu quá hạn chuyển sang EXPIRED (BR-45) */
  @Cron(CronExpression.EVERY_10_MINUTES, { name: 'J-02' })
  async expireRequests(): Promise<void> {
    const count = await this.sessions.expireOverdue();
    if (count > 0) this.logger.log(`J-02 đã cho ${count} yêu cầu hết hạn`);
  }

  /** J-04 · Buổi CONFIRMED quá 48 giờ kể từ giờ kết thúc → COMPLETED (BR-53) */
  @Cron(CronExpression.EVERY_HOUR, { name: 'J-04' })
  async autoCompleteSessions(): Promise<void> {
    const count = await this.sessions.autoCompleteOverdue();
    if (count > 0) {
      this.logger.log(`J-04 đã tự hoàn thành ${count} buổi mentoring`);
    }
  }

  /**
   * J-05 · Dọn token đã hết hạn.
   *
   * Gồm token xác thực email và token đặt lại mật khẩu (BR-03, BR-04), cùng
   * refresh token đã quá hạn hoặc đã bị thu hồi (BR-08). Token đã dùng rồi cũng
   * dọn luôn — giữ lại không có tác dụng gì ngoài việc làm bảng phình lên.
   */
  @Cron(CronExpression.EVERY_DAY_AT_3AM, { name: 'J-05' })
  async cleanExpiredTokens(): Promise<void> {
    const now = new Date();

    const [authTokens, refreshTokens] = await Promise.all([
      this.prisma.authToken.deleteMany({
        where: {
          OR: [{ expiresAt: { lte: now } }, { usedAt: { not: null } }],
        },
      }),
      this.prisma.refreshToken.deleteMany({
        where: {
          OR: [{ expiresAt: { lte: now } }, { revokedAt: { not: null } }],
        },
      }),
    ]);

    const total = authTokens.count + refreshTokens.count;
    if (total > 0) {
      this.logger.log(
        `J-05 đã dọn ${authTokens.count} token xác thực và ` +
          `${refreshTokens.count} refresh token`,
      );
    }
  }
}
