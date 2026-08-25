import { AUTH_RULES, validateEnv } from './env.validation';

const SECRET = 'x'.repeat(48);

const validEnv = {
  DATABASE_URL: 'postgresql://u:p@host/db?sslmode=require',
  DIRECT_URL: 'postgresql://u:p@host/db?sslmode=require',
  JWT_ACCESS_SECRET: SECRET,
};

describe('validateEnv', () => {
  it('bỏ qua biến môi trường không được khai trong schema', () => {
    // Ghim lại việc bỏ `JWT_REFRESH_SECRET`: refresh token là chuỗi ngẫu nhiên
    // chứ không phải JWT nên không có gì để ký. Một tệp .env cũ còn sót biến này
    // vẫn phải khởi động được, chỉ là giá trị đó bị bỏ qua.
    const env = validateEnv({ ...validEnv, JWT_REFRESH_SECRET: SECRET });
    expect(env).not.toHaveProperty('JWT_REFRESH_SECRET');
  });

  it('chấp nhận cấu hình tối thiểu và điền giá trị mặc định', () => {
    const env = validateEnv(validEnv);

    expect(env.NODE_ENV).toBe('development');
    expect(env.PORT).toBe(3001);
    expect(env.FRONTEND_URL).toBe('http://localhost:3000');
    expect(env.JWT_ACCESS_TTL).toBe('15m');
    expect(env.JWT_REFRESH_TTL).toBe('7d');
  });

  it('chuyển PORT từ chuỗi sang số', () => {
    expect(validateEnv({ ...validEnv, PORT: '4000' }).PORT).toBe(4000);
  });

  it('báo lỗi khi thiếu DATABASE_URL', () => {
    const missing: Record<string, unknown> = { ...validEnv };
    delete missing.DATABASE_URL;
    expect(() => validateEnv(missing)).toThrow(/DATABASE_URL/);
  });

  it('báo lỗi khi khóa JWT quá ngắn', () => {
    expect(() =>
      validateEnv({ ...validEnv, JWT_ACCESS_SECRET: 'ngan-qua' }),
    ).toThrow(/32 ký tự/);
  });

  it('báo lỗi khi FRONTEND_URL không phải URL', () => {
    expect(() =>
      validateEnv({ ...validEnv, FRONTEND_URL: 'khong-phai-url' }),
    ).toThrow(/FRONTEND_URL/);
  });

  it('cho phép để trống cấu hình email — hệ thống sẽ in link ra terminal', () => {
    const env = validateEnv(validEnv);
    expect(env.MAIL_HOST).toBeUndefined();
    expect(env.MAIL_FROM).toContain('NEU Mentor');
  });
});

describe('AUTH_RULES', () => {
  it('khớp với các quy tắc nghiệp vụ đã chốt', () => {
    // BR-02
    expect(AUTH_RULES.MIN_PASSWORD_LENGTH).toBe(8);
    // BR-03
    expect(AUTH_RULES.EMAIL_VERIFICATION_TTL_HOURS).toBe(24);
    // BR-04
    expect(AUTH_RULES.PASSWORD_RESET_TTL_HOURS).toBe(1);
    // BR-05
    expect(AUTH_RULES.MAX_FAILED_LOGINS).toBe(5);
    expect(AUTH_RULES.LOGIN_LOCK_MINUTES).toBe(15);
  });
});
