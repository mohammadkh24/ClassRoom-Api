import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';

import { JoinRequest } from '../entities/join-request.entity';
import { Meeting } from '../../meeting/entities/meeting.entity';
import { Participant } from '../../participant/entities/participant.entity';

import { joinRequestMessages } from 'src/common/enums/messages.enum';
import { JoinRequestStatus } from '../enums/join-request-status.enum';
import { MeetingStatus } from '../../meeting/enums/meeting-status.enum';
import { ParticipantStatus } from '../../participant/enums/participant-status.enum';

@Injectable()
export class JoinRequestHelperService {
  constructor(
    @InjectRepository(JoinRequest)
    private readonly joinRequestRepository: Repository<JoinRequest>,

    @InjectRepository(Meeting)
    private readonly meetingRepository: Repository<Meeting>,
  ) {}

  async getMeetingOrFail(id: string) {
    const meeting = await this.meetingRepository.findOne({
      where: { id },
    });

    if (!meeting) {
      throw new NotFoundException(joinRequestMessages.MEETING_NOT_FOUND);
    }

    return meeting;
  }

  async getLockedMeeting(manager: EntityManager, meetingId: string) {
    const meeting = await manager.findOne(Meeting, {
      where: { id: meetingId },
      lock: {
        mode: 'pessimistic_write',
      },
    });

    if (!meeting) {
      throw new NotFoundException(joinRequestMessages.MEETING_NOT_FOUND);
    }

    return meeting;
  }

  async getRequestOrFail(meetingId: string, requestId: string) {
    const request = await this.joinRequestRepository.findOne({
      where: {
        id: requestId,
        meetingId,
      },
    });

    if (!request) {
      throw new NotFoundException(joinRequestMessages.REQUEST_NOT_FOUND);
    }

    return request;
  }

  async ensureRequestExists(
    manager: EntityManager,
    meetingId: string,
    requestId: string,
  ) {
    const request = await manager.findOne(JoinRequest, {
      where: {
        id: requestId,
        meetingId,
      },
      lock: {
        mode: 'pessimistic_write',
      },
    });

    if (!request) {
      throw new NotFoundException(joinRequestMessages.REQUEST_NOT_FOUND);
    }

    return request;
  }

  ensureHost(meeting: Meeting, hostId: string) {
    if (meeting.hostId !== hostId) {
      throw new ForbiddenException(joinRequestMessages.HOST_ONLY);
    }
  }

  ensureRequestPending(request: JoinRequest) {
    if (request.status !== JoinRequestStatus.PENDING) {
      throw new BadRequestException(joinRequestMessages.REQUEST_NOT_PENDING);
    }
  }

  ensureMeetingCanBeJoined(meeting: Meeting) {
    if (
      meeting.status === MeetingStatus.ENDED ||
      meeting.status === MeetingStatus.CANCELLED
    ) {
      throw new BadRequestException(joinRequestMessages.MEETING_ENDED);
    }
  }

  ensureApprovalRequired(meeting: Meeting) {
    if (!meeting.approvalRequired) {
      throw new BadRequestException(joinRequestMessages.APPROVAL_NOT_REQUIRED);
    }
  }

  ensureGuestAccess(meeting: Meeting) {
    if (!meeting.guestAccess) {
      throw new ForbiddenException(joinRequestMessages.GUEST_ACCESS_DISABLED);
    }
  }

  ensureValidGuestName(guestName: string) {
    const normalizedName = guestName?.trim();

    if (
      !normalizedName ||
      normalizedName.length < 2 ||
      normalizedName.length > 100
    ) {
      throw new BadRequestException('نام مهمان باید بین ۲ تا ۱۰۰ کاراکتر باشد');
    }

    return normalizedName;
  }

  async ensureNotAlreadyJoined(
    manager: EntityManager,
    meetingId: string,
    userId: string,
  ) {
    const participant = await manager.findOne(Participant, {
      where: {
        meetingId,
        userId,
        status: ParticipantStatus.JOINED,
      },
    });

    if (participant) {
      throw new BadRequestException(joinRequestMessages.ALREADY_JOINED);
    }
  }

  async ensureNoPendingUserRequest(
    manager: EntityManager,
    meetingId: string,
    userId: string,
  ) {
    const request = await manager.findOne(JoinRequest, {
      where: {
        meetingId,
        userId,
        status: JoinRequestStatus.PENDING,
      },
    });

    if (request) {
      throw new BadRequestException(joinRequestMessages.ALREADY_PENDING);
    }
  }

  async ensureNoPendingGuestRequest(
    manager: EntityManager,
    meetingId: string,
    guestName: string,
  ) {
    const request = await manager
      .createQueryBuilder(JoinRequest, 'request')
      .where('request.meetingId = :meetingId', { meetingId })
      .andWhere('request.userId IS NULL')
      .andWhere('request.status = :status', {
        status: JoinRequestStatus.PENDING,
      })
      .andWhere('LOWER(TRIM(request.guestName)) = LOWER(:guestName)', {
        guestName,
      })
      .getOne();

    if (request) {
      throw new BadRequestException(joinRequestMessages.ALREADY_PENDING);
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
      throw new BadRequestException(joinRequestMessages.MEETING_FULL);
    }
  }
}
