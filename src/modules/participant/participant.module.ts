import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Participant } from './entities/participant.entity';
import { Meeting } from '../meeting/entities/meeting.entity';

import { ParticipantController } from './participant.controller';
import { ParticipantService } from './participant.service';
import { ParticipantHelperService } from './services/participant-helper.service';
import { GuestSessionModule } from '../guest-session/guest-session.module';
import { GuestAuthGuard } from 'src/common/guards/guest-auth.guard';

@Module({
  imports: [
    TypeOrmModule.forFeature([Participant, Meeting]),
    GuestSessionModule,
  ],
  controllers: [ParticipantController],
  providers: [ParticipantService, ParticipantHelperService, GuestAuthGuard],
  exports: [ParticipantService],
})
export class ParticipantModule {}
