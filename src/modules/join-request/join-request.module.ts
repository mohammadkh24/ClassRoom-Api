import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { JoinRequest } from './entities/join-request.entity';
import { Meeting } from '../meeting/entities/meeting.entity';
import { Participant } from '../participant/entities/participant.entity';

import { JoinRequestController } from './join-request.controller';
import { JoinRequestService } from './join-request.service';
import { JoinRequestHelperService } from './services/join-request-helper.service';
import { GuestSessionModule } from '../guest-session/guest-session.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([JoinRequest, Meeting, Participant]),
    GuestSessionModule,
  ],
  controllers: [JoinRequestController],
  providers: [JoinRequestService, JoinRequestHelperService],
  exports: [JoinRequestService],
})
export class JoinRequestModule {}
