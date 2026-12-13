import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { configurations } from './config/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TypeOrmDbConfig } from './config/typeorm-db-config';
import { UserModule } from './modules/user/user.module';
import { AuthModule } from './modules/auth/auth.module';
import { MeetingModule } from './modules/meeting/meeting.module';
import { ParticipantModule } from './modules/participant/participant.module';
import { JoinRequestModule } from './modules/join-request/join-request.module';
import { ChatModule } from './modules/chat/chat.module';
import { LiveKitModule } from './modules/livekit/livekit.module';
import { AttendanceModule } from './modules/attendance/attendance.module';
import { WebhookModule } from './modules/webhook/webhook.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
      load : configurations
    }),

    TypeOrmModule.forRootAsync({
      useClass: TypeOrmDbConfig,
      inject: [ConfigService],
    }),

    UserModule,

    AuthModule,

    MeetingModule,

    ParticipantModule,

    JoinRequestModule,

    ChatModule,

    LiveKitModule,

    AttendanceModule,

    WebhookModule,
  ],

})
export class AppModule {}
