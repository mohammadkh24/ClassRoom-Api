import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Participant } from '../participant/entities/participant.entity';
import { GuestSessionService } from './guest-session.service';

@Module({
  imports: [TypeOrmModule.forFeature([Participant])],
  providers: [GuestSessionService],
  exports: [GuestSessionService],
})
export class GuestSessionModule {}
