
import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';

import { Meeting } from '../meeting/entities/meeting.entity';
import { Participant } from '../participant/entities/participant.entity';
import { Attendance } from '../attendance/entities/attendance.entity';
import { WebhookEvent } from './entities/webhook-event.entity';

import { AttendanceHelperService } from '../attendance/services/attendance-helper.service';

interface LiveKitWebhookPayload {
  id: string;
  event: string;
  createdAt?: number;
  room?: {
    name?: string;
  };
  participant?: {
    identity?: string;
    name?: string;
  };
}

@Injectable()
export class WebhookService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly attendanceHelperService: AttendanceHelperService,
  ) {}

  async handleEvent(event: LiveKitWebhookPayload) {
    if (!event.id || !event.event) {
      return { processed: false };
    }

    return this.dataSource.transaction(async (manager) => {
      const eventRepository = manager.getRepository(WebhookEvent);

      const insertResult = await eventRepository
        .createQueryBuilder()
        .insert()
        .values({
          eventId: event.id,
          eventType: event.event,
        })
        .orIgnore()
        .returning(['id'])
        .execute();

      if (insertResult.identifiers.length === 0) {
        return {
          processed: false,
          duplicate: true,
        };
      }

      if (
        event.event !== 'participant_joined' &&
        event.event !== 'participant_left'
      ) {
        return { processed: true };
      }

      const roomName = event.room?.name;
      const identity = event.participant?.identity;

      if (!roomName || !identity) {
        return { processed: true };
      }

      const [identityType, identityId] = identity.split(':');

      if (
        !identityId ||
        (identityType !== 'user' && identityType !== 'guest')
      ) {
        return { processed: true };
      }

      const meetingRepository = manager.getRepository(Meeting);
      const participantRepository = manager.getRepository(Participant);
      const attendanceRepository = manager.getRepository(Attendance);

      const meeting = await meetingRepository.findOne({
        where: { roomName },
        select: {
          id: true,
        },
      });

      if (!meeting) {
        return { processed: true };
      }

      const participant = await participantRepository.findOne({
        where: {
          meetingId: meeting.id,
          ...(identityType === 'user'
            ? { userId: identityId }
            : { guestId: identityId }),
        },
        select: {
          id: true,
        },
      });

      if (!participant) {
        return { processed: true };
      }

      const eventDate =
        typeof event.createdAt === 'number'
          ? new Date(event.createdAt * 1000)
          : new Date();

      if (Number.isNaN(eventDate.getTime())) {
        return { processed: true };
      }

      const attendance = await attendanceRepository.findOne({
        where: {
          meetingId: meeting.id,
          participantId: participant.id,
        },
      });

      if (event.event === 'participant_joined') {
        if (!attendance) {
          await this.attendanceHelperService.findOrCreate(
            manager,
            meeting.id,
            participant.id,
            eventDate,
          );
        } else if (
          attendance.leftAt &&
          eventDate.getTime() > attendance.leftAt.getTime()
        ) {
          await this.attendanceHelperService.findOrCreate(
            manager,
            meeting.id,
            participant.id,
            eventDate,
          );
        }
      }

      if (event.event === 'participant_left') {
        if (
          attendance &&
          !attendance.leftAt &&
          eventDate.getTime() >= attendance.joinedAt.getTime()
        ) {
          attendance.leftAt = eventDate;

          attendance.durationSeconds =
            this.attendanceHelperService.calculateDuration(
              attendance.joinedAt,
              eventDate,
            );

          await attendanceRepository.save(attendance);
        }
      }

      return { processed: true };
    });
  }
}
