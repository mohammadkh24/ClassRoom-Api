
import { Injectable } from '@nestjs/common';
import { DataSource, In  , IsNull } from 'typeorm';

import { Meeting } from '../meeting/entities/meeting.entity';
import { MeetingStatus } from '../meeting/enums/meeting-status.enum';

import { Participant } from '../participant/entities/participant.entity';
import { ParticipantStatus } from '../participant/enums/participant-status.enum';

import { Attendance } from '../attendance/entities/attendance.entity';
import { AttendanceHelperService } from '../attendance/services/attendance-helper.service';

import { WebhookEvent } from './entities/webhook-event.entity';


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

      if (!insertResult.raw?.length) {
        return {
          processed: false,
          duplicate: true,
        };
      }

      const supportedEvents = [
        'participant_joined',
        'participant_left',
        'room_finished',
      ];

      if (!supportedEvents.includes(event.event)) {
        return { processed: true };
      }

      const roomName = event.room?.name;

      if (!roomName) {
        return { processed: true };
      }

      const meetingRepository = manager.getRepository(Meeting);
      const participantRepository = manager.getRepository(Participant);
      const attendanceRepository = manager.getRepository(Attendance);

      const meeting = await meetingRepository.findOne({
        where: { roomName },
        lock: { mode: 'pessimistic_write' },
      });

      if (!meeting) {
        return { processed: true };
      }

      const eventDate =
        typeof event.createdAt === 'number'
          ? new Date(event.createdAt * 1000)
          : new Date();

      if (Number.isNaN(eventDate.getTime())) {
        return { processed: true };
      }

      // Handle room_finished
      if (event.event === 'room_finished') {
        if (meeting.status !== MeetingStatus.LIVE) {
          return { processed: true };
        }

        await participantRepository.update(
          {
            meetingId: meeting.id,
            status: ParticipantStatus.JOINED,
          },
          {
            status: ParticipantStatus.LEFT,
            leftAt: eventDate,
          },
        );

        const openAttendances = await attendanceRepository.find({
          where: {
            meetingId: meeting.id,
            leftAt: IsNull(),
          },
        });

        for (const attendance of openAttendances) {
          attendance.leftAt = eventDate;

          attendance.durationSeconds =
            this.attendanceHelperService.calculateDuration(
              attendance.joinedAt,
              eventDate,
            );
        }

        if (openAttendances.length) {
          await attendanceRepository.save(openAttendances);
        }

        meeting.status = MeetingStatus.ENDED;
        meeting.endedAt = eventDate;

        await meetingRepository.save(meeting);

        return { processed: true };
      }

      // Handle participant events
      const identity = event.participant?.identity;

      if (!identity) {
        return { processed: true };
      }

      const [identityType, identityId] = identity.split(':');

      if (
        !identityId ||
        (identityType !== 'user' && identityType !== 'guest')
      ) {
        return { processed: true };
      }

      const participant = await participantRepository.findOne({
        where: {
          meetingId: meeting.id,
          ...(identityType === 'user'
            ? { userId: identityId }
            : { guestId: identityId }),
          status: In([
            ParticipantStatus.JOINED,
            ParticipantStatus.LEFT,
          ]),
        },
        select: {
          id: true,
        },
      });

      if (!participant) {
        return { processed: true };
      }

      const attendance = await attendanceRepository.findOne({
        where: {
          meetingId: meeting.id,
          participantId: participant.id,
        },
      });

      // Handle participant_joined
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

      // Handle participant_left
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
