import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

/**
 * Đặt Global để mọi module khác dùng được PrismaService mà không phải import
 * lại ở từng chỗ. Chỉ có một kết nối database duy nhất cho toàn ứng dụng.
 */
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
