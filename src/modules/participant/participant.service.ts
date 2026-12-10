import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Participant } from './entities/participant.entity';
import { Meeting } from '../meeting/entities/meeting.entity';
import { participantMessages } from 'src/common/enums/messages.enum';
import { MeetingStatus } from '../meeting/enums/meeting-status.enum';
import { ParticipantStatus } from './enums/participant-status.enum';
import { ParticipantRole } from './enums/participant-role.enum';

@Injectable()
export class ParticipantService {
  constructor(
    @InjectRepository(Participant)
    private readonly participantRepository: Repository<Participant>,

    @InjectRepository(Meeting)
    private readonly meetingRepository: Repository<Meeting>,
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

  async joinMeeting(meetingId: string, userId: string) {
    const meeting = await this.meetingRepository.findOne({
      where: { id: meetingId },
    });

    if (!meeting) {
      throw new NotFoundException(participantMessages.MEETING_NOT_FOUND);
    }

    if (meeting.approvalRequired) {
      throw new BadRequestException(
        participantMessages.APPROVAL_REQUIRED,
      );
    }

    if (
      meeting.status === MeetingStatus.ENDED ||
      meeting.status === MeetingStatus.CANCELLED
    ) {
      throw new BadRequestException(participantMessages.MEETING_ENDED);
    }

    const existingParticipant = await this.participantRepository.findOne({
      where: { meetingId, userId },
    });

    if (existingParticipant?.status === ParticipantStatus.JOINED) {
      throw new BadRequestException(participantMessages.ALREADY_JOINED);
    }

    const participantCount = await this.participantRepository.count({
      where: {
        meetingId,
        status: ParticipantStatus.JOINED,
      },
    });

    if (participantCount >= meeting.maxParticipants) {
      throw new BadRequestException(participantMessages.MEETING_FULL);
    }

    if (existingParticipant) {
      existingParticipant.status = ParticipantStatus.JOINED;
      existingParticipant.joinedAt = new Date();
      existingParticipant.leftAt = null;

      return this.participantRepository.save(existingParticipant);
    }

    const participant = this.participantRepository.create({
      meetingId,
      userId,
      role: ParticipantRole.PARTICIPANT,
      status: ParticipantStatus.JOINED,
    });

    return this.participantRepository.save(participant);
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

    if (participant.status === ParticipantStatus.LEFT) {
      throw new BadRequestException(participantMessages.PARTICIPANT_NOT_FOUND);
    }

    participant.status = ParticipantStatus.LEFT;
    participant.leftAt = new Date();

    return this.participantRepository.save(participant);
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

    participant.status = ParticipantStatus.REMOVED;
    participant.leftAt = new Date();

    return this.participantRepository.save(participant);
  }

  async joinAsGuest(meetingId: string, guestName: string) {
    const meeting = await this.meetingRepository.findOne({
      where: { id: meetingId },
    });

    if (!meeting) {
      throw new NotFoundException(participantMessages.MEETING_NOT_FOUND);
    }

    if (
      meeting.status === MeetingStatus.ENDED ||
      meeting.status === MeetingStatus.CANCELLED
    ) {
      throw new BadRequestException(participantMessages.MEETING_ENDED);
    }

    if (!meeting.guestAccess) {
      throw new ForbiddenException(participantMessages.GUEST_ACCESS_DISABLED);
    }

    const participantCount = await this.participantRepository.count({
      where: {
        meetingId,
        status: ParticipantStatus.JOINED,
      },
    });

    if (participantCount >= meeting.maxParticipants) {
      throw new BadRequestException(participantMessages.MEETING_FULL);
    }

    const participant = this.participantRepository.create({
      meetingId,
      userId: null,
      guestName,
      role: ParticipantRole.PARTICIPANT,
      status: ParticipantStatus.JOINED,
    });

    return this.participantRepository.save(participant);
  }
}
