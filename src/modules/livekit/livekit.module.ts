import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { LiveKitController } from './livekit.controller';
import { LiveKitService } from './livekit.service';
import { LiveKitHelperService } from './services/livekit-helper.service';

import { Meeting } from '../meeting/entities/meeting.entity';
import { Participant } from '../participant/entities/participant.entity';
import { User } from '../user/entities/user.entity';

import { GuestSessionModule } from '../guest-session/guest-session.module';
import { AuthModule } from '../auth/auth.module';
import { GuestAuthGuard } from '../../common/guards/guest-auth.guard';

@Module({
  imports: [
    TypeOrmModule.forFeature([Meeting, Participant, User]),
    AuthModule,
    GuestSessionModule,
  ],
  controllers: [LiveKitController],
  providers: [LiveKitService, LiveKitHelperService, GuestAuthGuard],
  exports: [LiveKitService],
})
export class LiveKitModule {}
