import { Module } from '@nestjs/common';
import { MenteeProfileController } from './mentee-profile.controller';
import { MenteeProfileService } from './mentee-profile.service';
import { MenteeViewController } from './mentee-view.controller';
import { MentorProfileController } from './mentor-profile.controller';
import { MentorProfileService } from './mentor-profile.service';

@Module({
  controllers: [
    MenteeProfileController,
    MenteeViewController,
    MentorProfileController,
  ],
  providers: [MenteeProfileService, MentorProfileService],
})
export class ProfilesModule {}
