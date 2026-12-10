import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { JoinRequest } from '../entities/join-request.entity';
import { Meeting } from '../../meeting/entities/meeting.entity';

import { joinRequestMessages } from 'src/common/enums/messages.enum';
import { JoinRequestStatus } from '../enums/join-request-status.enum';
import { MeetingStatus } from '../../meeting/enums/meeting-status.enum';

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
}
