
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AuthModule } from '../auth/auth.module';
import { GuestSessionModule } from '../guest-session/guest-session.module';

import { Participant } from '../participant/entities/participant.entity';
import { Meeting } from '../meeting/entities/meeting.entity';

import { ChatService } from './chat.service';
import { ChatGateway } from './chat.gateway';

@Module({
  imports: [
    AuthModule,
    GuestSessionModule,
    TypeOrmModule.forFeature([Participant, Meeting]),
  ],
  providers: [ChatService, ChatGateway],
  exports: [ChatService],
})
export class ChatModule {}
