import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { WebhookController } from './webhook.controller';
import { WebhookService } from './webhook.service';
import { WebhookEvent } from './entities/webhook-event.entity';

import { AttendanceModule } from '../attendance/attendance.module';

@Module({
  imports: [TypeOrmModule.forFeature([WebhookEvent]), AttendanceModule],
  controllers: [WebhookController],
  providers: [WebhookService],
})
export class WebhookModule {}
