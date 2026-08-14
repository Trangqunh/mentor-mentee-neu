import { Module } from '@nestjs/common';
import { MenteeProfileController } from './mentee-profile.controller';
import { MenteeProfileService } from './mentee-profile.service';

@Module({
  controllers: [MenteeProfileController],
  providers: [MenteeProfileService],
})
export class ProfilesModule {}
