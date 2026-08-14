import { Module } from '@nestjs/common';
import { MenteeProfileController } from './mentee-profile.controller';
import { MenteeProfileService } from './mentee-profile.service';
import { MentorProfileController } from './mentor-profile.controller';
import { MentorProfileService } from './mentor-profile.service';

@Module({
  controllers: [MenteeProfileController, MentorProfileController],
  providers: [MenteeProfileService, MentorProfileService],
})
export class ProfilesModule {}
