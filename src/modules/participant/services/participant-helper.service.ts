import { BadRequestException, Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';

import { Meeting } from '../../meeting/entities/meeting.entity';
import { Participant } from '../entities/participant.entity';

import { MeetingStatus } from '../../meeting/enums/meeting-status.enum';
import { ParticipantStatus } from '../enums/participant-status.enum';

import { participantMessages } from 'src/common/enums/messages.enum';

@Injectable()
export class ParticipantHelperService {
  ensureMeetingCanBeJoined(meeting: Meeting) {
    if (
      meeting.status === MeetingStatus.ENDED ||
      meeting.status === MeetingStatus.CANCELLED
    ) {
      throw new BadRequestException(participantMessages.MEETING_ENDED);
    }
  }

  async ensureCapacity(manager: EntityManager, meeting: Meeting) {
    const participantCount = await manager.count(Participant, {
      where: {
        meetingId: meeting.id,
        status: ParticipantStatus.JOINED,
      },
    });

    if (participantCount >= meeting.maxParticipants) {
      throw new BadRequestException(participantMessages.MEETING_FULL);
    }
  }
}
