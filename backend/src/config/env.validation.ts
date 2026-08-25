import { z } from 'zod';

/**
 * Kiểm tra biến môi trường ngay khi ứng dụng khởi động.
 *
 * Thà chết sớm với thông báo rõ ràng còn hơn chạy được rồi lỗi lúc nửa đêm vì
 * thiếu một biến nào đó.
 */
const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  PORT: z.coerce.number().int().positive().default(3001),
  FRONTEND_URL: z.string().url().default('http://localhost:3000'),

  // Database (QĐ-13)
  DATABASE_URL: z
    .string()
    .min(1, 'Thiếu DATABASE_URL — xem backend/.env.example'),
  DIRECT_URL: z.string().min(1, 'Thiếu DIRECT_URL — xem backend/.env.example'),

  // Xác thực (BR-08)
  //
  // CHỈ access token là JWT nên chỉ nó cần khóa ký. Refresh token là chuỗi ngẫu
  // nhiên 48 byte, database chỉ lưu bản băm SHA-256 của nó — xem `TokenService`.
  // Chuỗi ngẫu nhiên không có gì để ký, nên không có `JWT_REFRESH_SECRET`.
  JWT_ACCESS_SECRET: z
    .string()
    .min(32, 'JWT_ACCESS_SECRET phải dài từ 32 ký tự'),
  JWT_ACCESS_TTL: z.string().default('15m'),
  /** Hạn của refresh token, mặc định 7 ngày theo BR-08 */
  JWT_REFRESH_TTL: z.string().default('7d'),

  // Email (BR-76). Để trống thì hệ thống in link ra terminal thay vì gửi mail.
  MAIL_HOST: z.string().optional(),
  MAIL_PORT: z.coerce.number().int().positive().optional(),
  MAIL_USER: z.string().optional(),
  MAIL_PASSWORD: z.string().optional(),
  MAIL_FROM: z.string().default('NEU Mentor <no-reply@neu-mentor.local>'),

  // Seed
  SEED_ADMIN_EMAIL: z.string().optional(),
  SEED_ADMIN_PASSWORD: z.string().optional(),
  SEED_ADMIN_NAME: z.string().optional(),
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(raw);

  if (!result.success) {
    const chi_tiet = result.error.issues
      .map((i) => `  - ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(`Biến môi trường không hợp lệ:\n${chi_tiet}\n`);
  }

  return result.data;
}

/** Hằng số nghiệp vụ liên quan tới xác thực — tra ở docs/02-dac-ta-nghiep-vu.md */
export const AUTH_RULES = {
  /** BR-02 · Mật khẩu tối thiểu 8 ký tự, có cả chữ và số */
  MIN_PASSWORD_LENGTH: 8,
  /** BR-03 · Liên kết xác thực email hiệu lực 24 giờ */
  EMAIL_VERIFICATION_TTL_HOURS: 24,
  /** BR-04 · Liên kết đặt lại mật khẩu hiệu lực 1 giờ */
  PASSWORD_RESET_TTL_HOURS: 1,
  /** BR-05 · Sai mật khẩu 5 lần trong 15 phút thì chặn 15 phút */
  MAX_FAILED_LOGINS: 5,
  LOGIN_LOCK_MINUTES: 15,
  /** BR-03 · Chặn gửi lại email xác thực quá 3 lần trong 15 phút */
  MAX_RESEND_PER_WINDOW: 3,
  RESEND_WINDOW_MINUTES: 15,
} as const;
