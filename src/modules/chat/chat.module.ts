import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { ChatGateway } from '../../gateways/chat.gateway';
import { AuthModule } from '../auth/auth.module';
import { GuestSessionModule } from '../guest-session/guest-session.module';
import { User } from '../user/entities/user.entity';
import { Participant } from '../participant/entities/participant.entity';

@Module({
  imports: [
    AuthModule,
    GuestSessionModule,
    TypeOrmModule.forFeature([User, Participant]),
  ],
  providers: [ChatGateway],
})
export class ChatModule {}
