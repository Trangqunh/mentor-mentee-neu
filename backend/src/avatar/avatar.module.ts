import { Module } from '@nestjs/common';
import { AvatarController } from './avatar.controller';
import { AvatarService } from './avatar.service';

/** Ảnh đại diện của người dùng (BR-11, QĐ-16) */
@Module({
  controllers: [AvatarController],
  providers: [AvatarService],
})
export class AvatarModule {}
