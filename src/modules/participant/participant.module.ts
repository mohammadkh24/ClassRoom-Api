
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Participant } from './entities/participant.entity';
import { ParticipantController } from './participant.controller';
import { ParticipantService } from './participant.service';
import { Meeting } from '../meeting/entities/meeting.entity';
import { ParticipantHelperService } from './services/participant-helper.service';

@Module({
  imports: [TypeOrmModule.forFeature([Participant , Meeting])],
  controllers: [ParticipantController],
  providers: [ParticipantService , ParticipantHelperService],
  exports: [ParticipantService],
})
export class ParticipantModule {}
