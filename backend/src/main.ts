import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import { join } from 'node:path';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const config = app.get(ConfigService);
  const logger = new Logger('Bootstrap');

  // Toàn bộ API nằm dưới /api để không đụng route của frontend khi cùng tên miền
  app.setGlobalPrefix('api');

  // Ảnh đại diện người dùng tải lên (BR-11, QĐ-16). Nằm NGOÀI tiền tố /api vì
  // đây là tệp tĩnh, không phải endpoint — địa chỉ có dạng
  // http://localhost:3001/uploads/avatars/<tên tệp>
  app.useStaticAssets(join(process.cwd(), 'uploads'), {
    prefix: '/uploads/',
    // Ảnh có tên chứa phần ngẫu nhiên và không bao giờ bị ghi lại, nên cho
    // trình duyệt giữ lâu trong bộ đệm
    maxAge: '7d',
    index: false,
  });

  // Đọc cookie httpOnly chứa refresh token
  app.use(cookieParser());

  // Kiểm tra và chuẩn hóa dữ liệu vào cho mọi endpoint
  app.useGlobalPipes(
    new ValidationPipe({
      // Bỏ mọi trường không khai trong DTO, chống gửi thêm trường lạ
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
    }),
  );

  // Cho phép frontend gọi API kèm cookie
  const frontendUrl = config.get<string>('FRONTEND_URL')!;
  app.enableCors({ origin: frontendUrl, credentials: true });

  // Đóng kết nối database gọn gàng khi tiến trình bị dừng
  app.enableShutdownHooks();

  // Swagger — trang thử API, đồng thời là phụ lục tài liệu của khóa luận
  const swaggerConfig = new DocumentBuilder()
    .setTitle('NEU Mentor API')
    .setDescription(
      'API của Website kết nối Mentor – Mentee dành cho sinh viên Đại học Kinh tế Quốc dân.\n\n' +
        'Các mã UC-xx và BR-xx trong mô tả tham chiếu tới docs/02-dac-ta-nghiep-vu.md.',
    )
    .setVersion('1.0')
    .addBearerAuth(
      { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      'bearer',
    )
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document, {
    swaggerOptions: { persistAuthorization: true },
    customSiteTitle: 'NEU Mentor API',
  });

  const port = Number(config.get<string>('PORT') ?? 3001);
  await app.listen(port);

  logger.log(`API           http://localhost:${port}/api`);
  logger.log(`Tài liệu API  http://localhost:${port}/api/docs`);
  logger.log(`Sức khỏe      http://localhost:${port}/api/health`);
  logger.log(`Ảnh tải lên   http://localhost:${port}/uploads/avatars/`);
}

void bootstrap();
