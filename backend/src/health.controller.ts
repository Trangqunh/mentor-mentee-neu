import { Controller, Get } from '@nestjs/common';
import { PrismaService } from './prisma/prisma.service';

/**
 * Điểm kiểm tra sức khỏe hệ thống. Dùng để xác nhận backend chạy được và
 * kết nối database còn sống — cần cho lúc triển khai lên Render.
 */
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async check() {
    const started = Date.now();
    let database: 'ok' | 'error' = 'ok';
    let tableCount: number | null = null;

    try {
      const rows = await this.prisma.$queryRaw<{ count: bigint }[]>`
        select count(*)::bigint as count
        from information_schema.tables
        where table_schema = 'public' and table_type = 'BASE TABLE'
      `;
      tableCount = Number(rows[0].count);
    } catch {
      database = 'error';
    }

    return {
      status: database === 'ok' ? 'ok' : 'degraded',
      database,
      tableCount,
      latencyMs: Date.now() - started,
      timestamp: new Date().toISOString(),
    };
  }
}
