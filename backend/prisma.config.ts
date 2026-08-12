import 'dotenv/config';
import { defineConfig, env } from 'prisma/config';

// Prisma 7 không tự nạp biến môi trường nữa, phải nạp thủ công bằng dotenv (xem
// docs/03-thiet-ke-du-lieu.md mục 8).
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'npx ts-node prisma/seed.ts',
  },
  datasource: {
    // Migration cần kết nối trực tiếp, không đi qua pooler của Neon
    url: env('DIRECT_URL'),
  },
});
