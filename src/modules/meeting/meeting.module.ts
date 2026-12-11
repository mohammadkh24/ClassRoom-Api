
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Meeting } from './entities/meeting.entity';
import { MeetingService } from './meeting.service';
import { MeetingController } from './meeting.controller';
import { GuestMeetingController } from './guest-meeting.controller';
import { Participant } from '../participant/entities/participant.entity';
import { GuestSessionModule } from '../guest-session/guest-session.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Meeting, Participant]),
    GuestSessionModule,
  ],
  controllers: [
    MeetingController,
    GuestMeetingController,
  ],
  providers: [MeetingService],
  exports: [TypeOrmModule],
})
export class MeetingModule {}
