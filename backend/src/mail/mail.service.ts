import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createTransport, type Transporter } from 'nodemailer';

/**
 * Gửi email. Theo BR-76 hệ thống chỉ gửi email cho đúng hai việc:
 * xác thực tài khoản và đặt lại mật khẩu.
 *
 * HAI CHẾ ĐỘ HOẠT ĐỘNG
 *   - Có cấu hình MAIL_HOST + MAIL_USER + MAIL_PASSWORD → gửi thật qua SMTP
 *   - Chưa cấu hình → in nội dung và liên kết ra terminal
 *
 * Chế độ in ra terminal cho phép phát triển và kiểm thử ngay mà không cần đăng
 * ký dịch vụ email nào. Khi nào cần email thật thì chỉ điền biến môi trường,
 * không phải sửa dòng code nào.
 */
@Injectable()
export class MailService implements OnModuleInit {
  private readonly logger = new Logger(MailService.name);
  private transporter: Transporter | null = null;
  private readonly from: string;
  private readonly frontendUrl: string;

  constructor(private readonly config: ConfigService) {
    this.from = this.config.get<string>('MAIL_FROM')!;
    this.frontendUrl = this.config.get<string>('FRONTEND_URL')!;
  }

  onModuleInit(): void {
    const host = this.config.get<string>('MAIL_HOST');
    const user = this.config.get<string>('MAIL_USER');
    const password = this.config.get<string>('MAIL_PASSWORD');

    if (host && user && password) {
      this.transporter = createTransport({
        host,
        port: this.config.get<number>('MAIL_PORT') ?? 587,
        secure: false,
        auth: { user, pass: password },
      });
      this.logger.log(`Gửi email thật qua SMTP: ${host}`);
    } else {
      this.logger.warn(
        'Chưa cấu hình SMTP — email sẽ được in ra terminal thay vì gửi đi. ' +
          'Điền MAIL_HOST, MAIL_USER, MAIL_PASSWORD trong .env để gửi thật.',
      );
    }
  }

  get isRealSendingEnabled(): boolean {
    return this.transporter !== null;
  }

  /** BR-03 · Email xác thực tài khoản */
  async sendEmailVerification(
    to: string,
    fullName: string,
    token: string,
  ): Promise<void> {
    const link = `${this.frontendUrl}/verify-email?token=${token}`;
    await this.send({
      to,
      subject: 'Xác thực tài khoản NEU Mentor',
      heading: 'Xác thực địa chỉ email',
      greeting: `Xin chào ${fullName},`,
      body:
        'Cảm ơn bạn đã đăng ký NEU Mentor. Bấm vào liên kết dưới đây để xác thực ' +
        'địa chỉ email và bắt đầu sử dụng hệ thống. Liên kết có hiệu lực trong 24 giờ.',
      buttonLabel: 'Xác thực email',
      link,
    });
  }

  /** BR-04 · Email đặt lại mật khẩu */
  async sendPasswordReset(
    to: string,
    fullName: string,
    token: string,
  ): Promise<void> {
    const link = `${this.frontendUrl}/reset-password?token=${token}`;
    await this.send({
      to,
      subject: 'Đặt lại mật khẩu NEU Mentor',
      heading: 'Đặt lại mật khẩu',
      greeting: `Xin chào ${fullName},`,
      body:
        'Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản của bạn. ' +
        'Liên kết dưới đây có hiệu lực trong 1 giờ và chỉ dùng được một lần. ' +
        'Nếu không phải bạn yêu cầu, hãy bỏ qua email này.',
      buttonLabel: 'Đặt lại mật khẩu',
      link,
    });
  }

  // -------------------------------------------------------------------------

  private async send(mail: {
    to: string;
    subject: string;
    heading: string;
    greeting: string;
    body: string;
    buttonLabel: string;
    link: string;
  }): Promise<void> {
    if (!this.transporter) {
      this.printToConsole(mail);
      return;
    }

    try {
      await this.transporter.sendMail({
        from: this.from,
        to: mail.to,
        subject: mail.subject,
        text: `${mail.greeting}\n\n${mail.body}\n\n${mail.link}\n`,
        html: this.renderHtml(mail),
      });
      this.logger.log(`Đã gửi "${mail.subject}" tới ${mail.to}`);
    } catch (e) {
      // Không để việc gửi email thất bại làm hỏng luồng đăng ký (ngoại lệ E3
      // của UC-01). Ghi log và in link ra terminal để vẫn dùng được.
      this.logger.error(
        `Gửi email tới ${mail.to} thất bại: ${e instanceof Error ? e.message : String(e)}`,
      );
      this.printToConsole(mail);
    }
  }

  private printToConsole(mail: {
    to: string;
    subject: string;
    link: string;
  }): void {
    const line = '='.repeat(78);
    // Dùng process.stdout để khối này nổi bật, không bị lẫn vào log của Nest
    process.stdout.write(
      `\n${line}\n` +
        `  EMAIL (che do in ra terminal — chua cau hinh SMTP)\n` +
        `${line}\n` +
        `  Gui toi : ${mail.to}\n` +
        `  Tieu de : ${mail.subject}\n` +
        `\n  LIEN KET (mo trong trinh duyet khi frontend da co trang):\n` +
        `  ${mail.link}\n` +
        `\n  TOKEN (dan vao o "token" khi thu bang Swagger):\n` +
        `  ${this.extractToken(mail.link) ?? '(khong tach duoc)'}\n` +
        `${line}\n\n`,
    );

    this.writeToOutbox(mail);
  }

  /**
   * Ghi email vào thư mục .mail-outbox/ để tiện tra lại.
   *
   * `latest.json` luôn là email vừa gửi — mở file này nhanh hơn cuộn tìm trong
   * terminal, và kịch bản kiểm thử tự động cũng đọc được liên kết từ đây.
   * `history.log` giữ toàn bộ để đối chiếu khi cần.
   *
   * Thư mục này đã nằm trong .gitignore.
   */
  private writeToOutbox(mail: {
    to: string;
    subject: string;
    link: string;
  }): void {
    try {
      const dir = join(process.cwd(), '.mail-outbox');
      mkdirSync(dir, { recursive: true });

      const record = {
        to: mail.to,
        subject: mail.subject,
        /** Dán trường này vào ô "token" của Swagger */
        token: this.extractToken(mail.link),
        /** Mở trong trình duyệt khi frontend đã có trang tương ứng */
        link: mail.link,
        sentAt: new Date().toISOString(),
      };
      writeFileSync(
        join(dir, 'latest.json'),
        JSON.stringify(record, null, 2),
        'utf8',
      );
      appendFileSync(
        join(dir, 'history.log'),
        `${JSON.stringify(record)}\n`,
        'utf8',
      );
    } catch (e) {
      this.logger.warn(
        `Không ghi được vào .mail-outbox: ${e instanceof Error ? e.message : String(e)}`,
      );
    }
  }

  /** Tách phần token ra khỏi đường link, để copy-dán thẳng vào Swagger */
  private extractToken(link: string): string | null {
    try {
      return new URL(link).searchParams.get('token');
    } catch {
      return null;
    }
  }

  private renderHtml(mail: {
    heading: string;
    greeting: string;
    body: string;
    buttonLabel: string;
    link: string;
  }): string {
    return `<!DOCTYPE html>
<html lang="vi">
  <body style="margin:0;padding:24px;background:#f4f5f7;font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1f2430">
    <table role="presentation" style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:12px;padding:32px">
      <tr><td>
        <h1 style="margin:0 0 16px;font-size:20px">${mail.heading}</h1>
        <p style="margin:0 0 12px;font-size:15px">${mail.greeting}</p>
        <p style="margin:0 0 24px;font-size:15px;line-height:1.6">${mail.body}</p>
        <p style="margin:0 0 24px">
          <a href="${mail.link}"
             style="display:inline-block;padding:12px 20px;background:#1f6feb;color:#ffffff;
                    text-decoration:none;border-radius:8px;font-size:15px">${mail.buttonLabel}</a>
        </p>
        <p style="margin:0;font-size:13px;color:#6b7280;line-height:1.6">
          Nếu nút không hoạt động, sao chép liên kết sau vào trình duyệt:<br>
          <span style="word-break:break-all">${mail.link}</span>
        </p>
      </td></tr>
    </table>
    <p style="text-align:center;margin:16px 0 0;font-size:12px;color:#9ca3af">
      NEU Mentor — Website kết nối Mentor và Mentee, Đại học Kinh tế Quốc dân
    </p>
  </body>
</html>`;
  }
}
