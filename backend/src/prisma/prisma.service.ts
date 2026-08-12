import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';

/**
 * Cầu nối duy nhất tới database.
 *
 * Prisma 7 bắt buộc dùng driver adapter cho các hệ SQL, nên ở đây dùng
 * `@prisma/adapter-pg` — tức là thư viện `pg` của Node. Điều này cũng giúp
 * tránh luôn vấn đề IPv6 mà Prisma CLI gặp phải (xem mục 8.1 của
 * docs/03-thiet-ke-du-lieu.md), vì `pg` thử song song cả IPv4 và IPv6.
 *
 * Dùng DATABASE_URL (qua pooler của Neon), không dùng DIRECT_URL.
 */
@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);

  constructor(config: ConfigService) {
    const connectionString = config.get<string>('DATABASE_URL');
    if (!connectionString) {
      throw new Error('Thiếu biến môi trường DATABASE_URL');
    }

    super({
      adapter: new PrismaPg({ connectionString }),
      log:
        config.get<string>('NODE_ENV') === 'development'
          ? [{ emit: 'event', level: 'query' }, 'warn', 'error']
          : ['warn', 'error'],
    });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
    this.logger.log('Đã kết nối database');
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
    this.logger.log('Đã ngắt kết nối database');
  }
}
