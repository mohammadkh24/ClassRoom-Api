import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Meeting } from './entities/meeting.entity';
import { MeetingService } from './meeting.service';
import { MeetingController } from './meeting.controller';
import { Participant } from '../participant/entities/participant.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Meeting, Participant])],
  controllers: [MeetingController],
  providers: [MeetingService],
  exports: [TypeOrmModule],
})

export class MeetingModule {}