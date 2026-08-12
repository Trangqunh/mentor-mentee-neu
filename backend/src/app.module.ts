import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { HealthController } from './health.controller';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [
    // Nạp .env cho toàn ứng dụng. Prisma 7 không tự nạp nữa nên phải làm ở đây.
    ConfigModule.forRoot({ isGlobal: true, cache: true }),
    PrismaModule,
  ],
  controllers: [AppController, HealthController],
  providers: [AppService],
})
export class AppModule {}
