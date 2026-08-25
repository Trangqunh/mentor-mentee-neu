import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { AdminModule } from './admin/admin.module';
import { AuthModule } from './auth/auth.module';
import { ApplicationsModule } from './applications/applications.module';
import { AvailabilityModule } from './availability/availability.module';
import { AvatarModule } from './avatar/avatar.module';
import { JobsModule } from './jobs/jobs.module';
import { CatalogModule } from './catalog/catalog.module';
import { MentorsModule } from './mentors/mentors.module';
import { NotificationsModule } from './notifications/notifications.module';
import { ProfilesModule } from './profiles/profiles.module';
import { ReviewsModule } from './reviews/reviews.module';
import { SessionsModule } from './sessions/sessions.module';
import { PrismaExceptionFilter } from './common/filters/prisma-exception.filter';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { validateEnv } from './config/env.validation';
import { HealthController } from './health.controller';
import { MailModule } from './mail/mail.module';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      // Dừng ngay khi khởi động nếu thiếu hoặc sai biến môi trường
      validate: validateEnv,
    }),
    PrismaModule,
    MailModule,
    AuthModule,
    CatalogModule,
    ProfilesModule,
    AvailabilityModule,
    MentorsModule,
    SessionsModule,
    ReviewsModule,
    ApplicationsModule,
    AvatarModule,
    JobsModule,
    AdminModule,
    NotificationsModule,
  ],
  controllers: [HealthController],
  providers: [
    // Mặc định MỌI endpoint đều yêu cầu đăng nhập. Muốn mở thì thêm @Public().
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    // Chuyển mã lỗi PostgreSQL thành phản hồi HTTP dễ hiểu
    { provide: APP_FILTER, useClass: PrismaExceptionFilter },
  ],
})
export class AppModule {}
