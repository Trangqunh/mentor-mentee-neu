import 'dotenv/config';
import { defineConfig, env } from 'prisma/config';

// Prisma 7 không tự nạp biến môi trường nữa, phải nạp thủ công bằng dotenv (xem
// docs/03-thiet-ke-du-lieu.md mục 8).
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    // tsx (không phải ts-node) vì Prisma Client sinh ra dùng import kiểu
    // `./internal/class.js`, ts-node không phân giải được sang file .ts
    seed: 'npx tsx prisma/seed.ts',
  },
  datasource: {
    // Migration cần kết nối trực tiếp, không đi qua pooler của Neon
    url: env('DIRECT_URL'),
  },
});
