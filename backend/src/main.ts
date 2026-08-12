import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);
  const logger = new Logger('Bootstrap');

  // Toàn bộ API nằm dưới /api để không đụng route của frontend khi cùng tên miền
  app.setGlobalPrefix('api');

  // Cho phép frontend gọi API kèm cookie (refresh token nằm trong httpOnly cookie)
  const frontendUrl =
    config.get<string>('FRONTEND_URL') ?? 'http://localhost:3000';
  app.enableCors({
    origin: frontendUrl,
    credentials: true,
  });

  // Đóng kết nối database gọn gàng khi tiến trình bị dừng
  app.enableShutdownHooks();

  const port = Number(config.get<string>('PORT') ?? 3001);
  await app.listen(port);

  logger.log(`API chạy tại http://localhost:${port}/api`);
  logger.log(`Kiểm tra sức khỏe: http://localhost:${port}/api/health`);
  logger.log(`Cho phép CORS từ: ${frontendUrl}`);
}

void bootstrap();
