import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';

import { JoinRequest } from './entities/join-request.entity';
import { Meeting } from '../meeting/entities/meeting.entity';
import { Participant } from '../participant/entities/participant.entity';

import { joinRequestMessages } from 'src/common/enums/messages.enum';
import { ParticipantStatus } from '../participant/enums/participant-status.enum';
import { JoinRequestStatus } from './enums/join-request-status.enum';
import { ParticipantRole } from '../participant/enums/participant-role.enum';

import { JoinRequestHelperService } from './services/join-request-helper.service';

@Injectable()
export class JoinRequestService {
  constructor(
    @InjectRepository(JoinRequest)
    private readonly joinRequestRepository: Repository<JoinRequest>,

    @InjectRepository(Participant)
    private readonly participantRepository: Repository<Participant>,

    private readonly helperService: JoinRequestHelperService,

    private readonly dataSource: DataSource,
  ) {}

  async createForUser(meetingId: string, userId: string) {
    const meeting = await this.helperService.getMeetingOrFail(meetingId);

    this.helperService.ensureMeetingCanBeJoined(meeting);

    if (!meeting.approvalRequired) {
      throw new BadRequestException(joinRequestMessages.APPROVAL_NOT_REQUIRED);
    }

    const existingParticipant = await this.participantRepository.findOne({
      where: {
        meetingId,
        userId,
        status: ParticipantStatus.JOINED,
      },
    });

    if (existingParticipant) {
      throw new BadRequestException(joinRequestMessages.ALREADY_JOINED);
    }

    const existingRequest = await this.joinRequestRepository.findOne({
      where: {
        meetingId,
        userId,
        status: JoinRequestStatus.PENDING,
      },
    });

    if (existingRequest) {
      throw new BadRequestException(joinRequestMessages.ALREADY_PENDING);
    }

    return this.joinRequestRepository.save(
      this.joinRequestRepository.create({
        meetingId,
        userId,
        guestName: null,
        status: JoinRequestStatus.PENDING,
      }),
    );
  }

  async createForGuest(meetingId: string, guestName: string) {
    const meeting = await this.helperService.getMeetingOrFail(meetingId);

    this.helperService.ensureMeetingCanBeJoined(meeting);

    if (!meeting.approvalRequired) {
      throw new BadRequestException(joinRequestMessages.APPROVAL_NOT_REQUIRED);
    }

    if (!meeting.guestAccess) {
      throw new ForbiddenException(joinRequestMessages.GUEST_ACCESS_DISABLED);
    }

    return this.joinRequestRepository.save(
      this.joinRequestRepository.create({
        meetingId,
        userId: null,
        guestName,
        status: JoinRequestStatus.PENDING,
      }),
    );
  }

  async findPending(meetingId: string, hostId: string) {
    const meeting = await this.helperService.getMeetingOrFail(meetingId);

    this.helperService.ensureHost(meeting, hostId);

    return this.joinRequestRepository.find({
      where: {
        meetingId,
        status: JoinRequestStatus.PENDING,
      },
      select: {
        id: true,
        userId: true,
        guestName: true,
        status: true,
        createdAt: true,
      },
      order: {
        createdAt: 'ASC',
      },
    });
  }

  async approve(meetingId: string, requestId: string, hostId: string) {
    return this.dataSource.transaction(async (manager) => {
      const meeting = await manager.findOne(Meeting, {
        where: { id: meetingId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!meeting) {
        throw new NotFoundException(joinRequestMessages.MEETING_NOT_FOUND);
      }

      this.helperService.ensureHost(meeting, hostId);
      this.helperService.ensureMeetingCanBeJoined(meeting);

      const request = await manager.findOne(JoinRequest, {
        where: {
          id: requestId,
          meetingId,
        },
        lock: { mode: 'pessimistic_write' },
      });

      if (!request) {
        throw new NotFoundException(joinRequestMessages.REQUEST_NOT_FOUND);
      }

      this.helperService.ensureRequestPending(request);

      const participantCount = await manager.count(Participant, {
        where: {
          meetingId,
          status: ParticipantStatus.JOINED,
        },
      });

      if (participantCount >= meeting.maxParticipants) {
        throw new BadRequestException(joinRequestMessages.MEETING_FULL);
      }

      if (request.userId) {
        let participant = await manager.findOne(Participant, {
          where: {
            meetingId,
            userId: request.userId,
          },
        });

        if (participant) {
          participant.status = ParticipantStatus.JOINED;
          participant.joinedAt = new Date();
          participant.leftAt = null;
        } else {
          participant = manager.create(Participant, {
            meetingId,
            userId: request.userId,
            guestName: null,
            role: ParticipantRole.PARTICIPANT,
            status: ParticipantStatus.JOINED,
          });
        }

        await manager.save(Participant, participant);
      } else {
        const participant = manager.create(Participant, {
          meetingId,
          userId: null,
          guestName: request.guestName,
          role: ParticipantRole.PARTICIPANT,
          status: ParticipantStatus.JOINED,
        });

        await manager.save(Participant, participant);
      }

      request.status = JoinRequestStatus.APPROVED;
      request.reviewedBy = hostId;
      request.reviewedAt = new Date();

      return manager.save(JoinRequest, request);
    });
  }

  async reject(meetingId: string, requestId: string, hostId: string) {
    const meeting = await this.helperService.getMeetingOrFail(meetingId);

    this.helperService.ensureHost(meeting, hostId);

    const request = await this.helperService.getRequestOrFail(
      meetingId,
      requestId,
    );

    this.helperService.ensureRequestPending(request);

    request.status = JoinRequestStatus.REJECTED;
    request.reviewedBy = hostId;
    request.reviewedAt = new Date();

    return this.joinRequestRepository.save(request);
  }
}
