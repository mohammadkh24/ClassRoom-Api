import { BadRequestException, Injectable } from '@nestjs/common';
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
    return this.dataSource.transaction(async (manager) => {
      const meeting = await this.helperService.getLockedMeeting(
        manager,
        meetingId,
      );

      this.helperService.ensureMeetingCanBeJoined(meeting);
      this.helperService.ensureApprovalRequired(meeting);

      await this.helperService.ensureNotAlreadyJoined(
        manager,
        meetingId,
        userId,
      );

      await this.helperService.ensureNoPendingUserRequest(
        manager,
        meetingId,
        userId,
      );

      const request = manager.create(JoinRequest, {
        meetingId,
        userId,
        guestName: null,
        status: JoinRequestStatus.PENDING,
      });

      return manager.save(JoinRequest, request);
    });
  }

  async createForGuest(meetingId: string, guestName: string) {
    return this.dataSource.transaction(async (manager) => {
      const meeting = await this.helperService.getLockedMeeting(
        manager,
        meetingId,
      );

      this.helperService.ensureMeetingCanBeJoined(meeting);
      this.helperService.ensureApprovalRequired(meeting);
      this.helperService.ensureGuestAccess(meeting);

      const normalizedGuestName =
        this.helperService.ensureValidGuestName(guestName);

      await this.helperService.ensureNoPendingGuestRequest(
        manager,
        meetingId,
        normalizedGuestName,
      );

      const request = manager.create(JoinRequest, {
        meetingId,
        userId: null,
        guestName: normalizedGuestName,
        status: JoinRequestStatus.PENDING,
      });

      return manager.save(JoinRequest, request);
    });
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
      const meeting = await this.helperService.getLockedMeeting(
        manager,
        meetingId,
      );

      this.helperService.ensureHost(meeting, hostId);
      this.helperService.ensureMeetingCanBeJoined(meeting);
      this.helperService.ensureApprovalRequired(meeting);

      const request = await this.helperService.ensureRequestExists(
        manager,
        meetingId,
        requestId,
      );

      this.helperService.ensureRequestPending(request);

      if (request.userId) {
        await this.approveUserRequest(manager, meeting, request);
      } else {
        await this.approveGuestRequest(manager, meeting, request);
      }

      request.status = JoinRequestStatus.APPROVED;
      request.reviewedBy = hostId;
      request.reviewedAt = new Date();

      return manager.save(JoinRequest, request);
    });
  }

  async reject(meetingId: string, requestId: string, hostId: string) {
    return this.dataSource.transaction(async (manager) => {
      const meeting = await this.helperService.getLockedMeeting(
        manager,
        meetingId,
      );

      this.helperService.ensureHost(meeting, hostId);

      const request = await this.helperService.ensureRequestExists(
        manager,
        meetingId,
        requestId,
      );

      this.helperService.ensureRequestPending(request);

      request.status = JoinRequestStatus.REJECTED;
      request.reviewedBy = hostId;
      request.reviewedAt = new Date();

      return manager.save(JoinRequest, request);
    });
  }

  private async approveUserRequest(
    manager: import('typeorm').EntityManager,
    meeting: Meeting,
    request: JoinRequest,
  ) {
    if (!request.userId) {
      throw new BadRequestException('شناسه کاربر معتبر نیست');
    }

    const userId = request.userId;

    await this.helperService.ensureNotAlreadyJoined(
      manager,
      meeting.id,
      userId,
    );

    await this.helperService.ensureCapacity(manager, meeting);

    const participant = await manager.findOne(Participant, {
      where: {
        meetingId: meeting.id,
        userId,
      },
    });

    if (participant) {
      participant.status = ParticipantStatus.JOINED;
      participant.joinedAt = new Date();
      participant.leftAt = null;

      await manager.save(Participant, participant);
      return;
    }

    const newParticipant = manager.create(Participant, {
      meetingId: meeting.id,
      userId,
      guestName: null,
      role: ParticipantRole.PARTICIPANT,
      status: ParticipantStatus.JOINED,
    });

    await manager.save(Participant, newParticipant);
  }

  private async approveGuestRequest(
    manager: import('typeorm').EntityManager,
    meeting: Meeting,
    request: JoinRequest,
  ) {
    const normalizedGuestName = this.helperService.ensureValidGuestName(
      request.guestName ?? '',
    );

    await this.helperService.ensureCapacity(manager, meeting);

    const participant = manager.create(Participant, {
      meetingId: meeting.id,
      userId: null,
      guestName: normalizedGuestName,
      role: ParticipantRole.PARTICIPANT,
      status: ParticipantStatus.JOINED,
    });

    await manager.save(Participant, participant);
  }
}
