import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';

import { Participant } from './entities/participant.entity';
import { Meeting } from '../meeting/entities/meeting.entity';

import { participantMessages } from 'src/common/enums/messages.enum';
import { ParticipantStatus } from './enums/participant-status.enum';
import { ParticipantRole } from './enums/participant-role.enum';
import { ParticipantHelperService } from './services/participant-helper.service';
import { GuestSessionService } from '../guest-session/guest-session.service';
import { MeetingStatus } from '../meeting/enums/meeting-status.enum';

@Injectable()
export class ParticipantService {
  constructor(
    @InjectRepository(Participant)
    private readonly participantRepository: Repository<Participant>,

    @InjectRepository(Meeting)
    private readonly meetingRepository: Repository<Meeting>,

    private readonly dataSource: DataSource,

    private readonly helperService: ParticipantHelperService,

    private readonly guestSessionService: GuestSessionService,
  ) {}

  async findAll(meetingId: string, requesterId: string) {
    const meeting = await this.meetingRepository.findOne({
      where: { id: meetingId },
    });

    if (!meeting) {
      throw new NotFoundException(participantMessages.MEETING_NOT_FOUND);
    }

    const isHost = meeting.hostId === requesterId;

    const isParticipant = await this.participantRepository.exist({
      where: {
        meetingId,
        userId: requesterId,
        status: ParticipantStatus.JOINED,
      },
    });

    if (!isHost && !isParticipant) {
      throw new ForbiddenException(participantMessages.FORBIDDEN);
    }

    return this.participantRepository.find({
      where: {
        meetingId,
        status: ParticipantStatus.JOINED,
      },
      select: {
        id: true,
        userId: true,
        guestName: true,
        role: true,
        status: true,
        joinedAt: true,
      },
      order: {
        joinedAt: 'ASC',
      },
    });
  }

  async findAllAsGuest(meetingId: string, guestId: string) {
    const meeting = await this.meetingRepository.findOne({
      where: { id: meetingId },
      select: {
        id: true,
        status: true,
      },
    });
  
    if (!meeting) {
      throw new NotFoundException('جلسه مورد نظر یافت نشد.');
    }
  
    if (meeting.status !== MeetingStatus.LIVE) {
      throw new BadRequestException('این جلسه در حال برگزاری نیست.');
    }
  
    const guest = await this.participantRepository.findOne({
      where: {
        meetingId,
        guestId,
        status: ParticipantStatus.JOINED,
      },
      select: {
        id: true,
      },
    });
  
    if (!guest) {
      throw new ForbiddenException('شما به این جلسه دسترسی ندارید.');
    }
  
    return this.participantRepository.find({
      where: {
        meetingId,
        status: ParticipantStatus.JOINED,
      },
      select: {
        id: true,
        userId: true,
        guestName: true,
        role: true,
        status: true,
        joinedAt: true,
      },
      order: {
        joinedAt: 'ASC',
      },
    });
  }

  async joinMeeting(meetingId: string, userId: string) {
    return this.dataSource.transaction(async (manager) => {
      const meeting = await manager.findOne(Meeting, {
        where: { id: meetingId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!meeting) {
        throw new NotFoundException(participantMessages.MEETING_NOT_FOUND);
      }

      this.helperService.ensureMeetingCanBeJoined(meeting);

      if (meeting.approvalRequired) {
        throw new BadRequestException(participantMessages.APPROVAL_REQUIRED);
      }

      let participant = await manager.findOne(Participant, {
        where: { meetingId, userId },
      });

      if (participant?.status === ParticipantStatus.JOINED) {
        throw new BadRequestException(participantMessages.ALREADY_JOINED);
      }

      await this.helperService.ensureCapacity(manager, meeting);

      if (participant) {
        participant.status = ParticipantStatus.JOINED;
        participant.joinedAt = new Date();
        participant.leftAt = null;
      } else {
        participant = manager.create(Participant, {
          meetingId,
          userId,
          role:
            meeting.hostId === userId
              ? ParticipantRole.HOST
              : ParticipantRole.PARTICIPANT,
          status: ParticipantStatus.JOINED,
        });
      }

      return manager.save(Participant, participant);
    });
  }

  async leaveMeeting(meetingId: string, userId: string) {
    const participant = await this.participantRepository.findOne({
      where: { meetingId, userId },
    });

    if (!participant) {
      throw new NotFoundException(participantMessages.PARTICIPANT_NOT_FOUND);
    }

    if (participant.role === ParticipantRole.HOST) {
      throw new ForbiddenException(participantMessages.HOST_CANNOT_LEAVE);
    }

    if (participant.status !== ParticipantStatus.JOINED) {
      throw new BadRequestException(participantMessages.PARTICIPANT_NOT_FOUND);
    }

    participant.status = ParticipantStatus.LEFT;
    participant.leftAt = new Date();

    return this.participantRepository.save(participant);
  }

  async leaveAsGuest(meetingId: string, guestId: string) {
    return this.dataSource.transaction(async (manager) => {
      const participant = await manager.findOne(Participant, {
        where: {
          meetingId,
          guestId,
        },
        lock: {
          mode: 'pessimistic_write',
        },
      });

      if (!participant) {
        throw new NotFoundException(participantMessages.PARTICIPANT_NOT_FOUND);
      }

      if (participant.status !== ParticipantStatus.JOINED) {
        throw new BadRequestException(
          participantMessages.PARTICIPANT_NOT_FOUND,
        );
      }

      participant.status = ParticipantStatus.LEFT;
      participant.leftAt = new Date();

      const savedParticipant = await manager.save(Participant, participant);

      const { guestTokenHash: _, ...safeParticipant } = savedParticipant;

      return safeParticipant;
    });
  }

  async removeParticipant(
    meetingId: string,
    participantId: string,
    hostId: string,
  ) {
    const meeting = await this.meetingRepository.findOne({
      where: { id: meetingId },
    });

    if (!meeting) {
      throw new NotFoundException(participantMessages.MEETING_NOT_FOUND);
    }

    if (meeting.hostId !== hostId) {
      throw new ForbiddenException(participantMessages.FORBIDDEN);
    }

    const participant = await this.participantRepository.findOne({
      where: {
        id: participantId,
        meetingId,
      },
    });

    if (!participant) {
      throw new NotFoundException(participantMessages.PARTICIPANT_NOT_FOUND);
    }

    if (participant.role === ParticipantRole.HOST) {
      throw new BadRequestException(participantMessages.HOST_CANNOT_LEAVE);
    }

    if (participant.status !== ParticipantStatus.JOINED) {
      throw new BadRequestException(participantMessages.PARTICIPANT_NOT_FOUND);
    }

    participant.status = ParticipantStatus.REMOVED;
    participant.leftAt = new Date();

    return this.participantRepository.save(participant);
  }

  async joinAsGuest(meetingId: string, guestName: string) {
    return this.dataSource.transaction(async (manager) => {
      const meeting = await manager.findOne(Meeting, {
        where: { id: meetingId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!meeting) {
        throw new NotFoundException(participantMessages.MEETING_NOT_FOUND);
      }

      this.helperService.ensureMeetingCanBeJoined(meeting);

      if (meeting.approvalRequired) {
        throw new BadRequestException(participantMessages.APPROVAL_REQUIRED);
      }

      if (!meeting.guestAccess) {
        throw new ForbiddenException(participantMessages.GUEST_ACCESS_DISABLED);
      }

      const normalizedGuestName = guestName.trim();

      if (normalizedGuestName.length < 2 || normalizedGuestName.length > 100) {
        throw new BadRequestException(
          'نام مهمان باید بین ۲ تا ۱۰۰ کاراکتر باشد',
        );
      }

      await this.helperService.ensureCapacity(manager, meeting);

      const { guestId, guestToken, guestTokenHash } =
        this.guestSessionService.createCredentials();

      const participant = manager.create(Participant, {
        meetingId,
        userId: null,
        guestId,
        guestTokenHash,
        guestName: normalizedGuestName,
        role: ParticipantRole.PARTICIPANT,
        status: ParticipantStatus.JOINED,
      });

      const savedParticipant = await manager.save(Participant, participant);

      const { guestTokenHash: _, ...safeParticipant } = savedParticipant;

      return {
        participant: safeParticipant,
        guestToken,
      };
    });
  }
}
