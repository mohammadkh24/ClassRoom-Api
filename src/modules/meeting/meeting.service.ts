import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { randomBytes, randomUUID } from 'crypto';
import * as bcrypt from 'bcrypt';

import { Meeting } from './entities/meeting.entity';
import { CreateMeetingDto } from './dto/create-meeting.dto';
import { UpdateMeetingDto } from './dto/update-meeting.dto';
import { MeetingQueryDto } from './dto/meeting-query.dto';

import { MeetingStatus } from './enums/meeting-status.enum';
import { Participant } from '../participant/entities/participant.entity';
import { ParticipantRole } from '../participant/enums/participant-role.enum';
import { ParticipantStatus } from '../participant/enums/participant-status.enum';

import { meetingMessages } from 'src/common/enums/messages.enum';

@Injectable()
export class MeetingService {
  constructor(
    @InjectRepository(Meeting)
    private readonly meetingRepository: Repository<Meeting>,
    private readonly dataSource: DataSource,
  ) {}

  // Create a new meeting
  async create(hostId: string, createMeetingDto: CreateMeetingDto) {
    const {
      title,
      description,
      scheduledAt,
      password,
      guestAccess,
      approvalRequired,
    } = createMeetingDto;

    this.validateScheduledAt(scheduledAt);

    const roomName = `meeting-${randomUUID()}`;
    const joinCode = randomBytes(4).toString('hex').toUpperCase();

    const passwordHash = password ? await bcrypt.hash(password, 12) : null;

    const meeting = this.meetingRepository.create({
      hostId,
      title,
      description,
      roomName,
      joinCode,
      passwordHash,
      scheduledAt: scheduledAt ? new Date(scheduledAt) : null,
      guestAccess: guestAccess ?? true,
      status: MeetingStatus.SCHEDULED,
      approvalRequired: approvalRequired ?? false,
    });

    return this.meetingRepository.save(meeting);
  }

  // Get all meetings created by the authenticated user
  async findAll(hostId: string, query: MeetingQueryDto) {
    const { status, page = 1, limit = 10 } = query;

    const queryBuilder = this.meetingRepository
      .createQueryBuilder('meeting')
      .where('meeting.hostId = :hostId', { hostId })
      .orderBy('meeting.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    if (status) {
      queryBuilder.andWhere('meeting.status = :status', { status });
    }

    const [meetings, total] = await queryBuilder.getManyAndCount();

    return {
      items: meetings,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // Get one meeting by ID
  async findOne(id: string, hostId: string) {
    const meeting = await this.getMeetingOrFail(id);

    this.ensureHost(meeting, hostId);

    return meeting;
  }

  async findOneAsGuest(
    meetingId: string,
    guestId: string,
    authenticatedMeetingId: string,
  ) {
    if (meetingId !== authenticatedMeetingId) {
      throw new ForbiddenException('شما به این جلسه دسترسی ندارید.');
    }

    const participant = await this.dataSource
      .getRepository(Participant)
      .findOne({
        where: {
          meetingId,
          guestId,
          status: ParticipantStatus.JOINED,
        },
        select: {
          id: true,
          guestId: true,
          guestName: true,
          role: true,
          status: true,
          joinedAt: true,
        },
      });

    if (!participant) {
      throw new ForbiddenException('شما دیگر عضو فعال این جلسه نیستید.');
    }

    const meeting = await this.meetingRepository.findOne({
      where: {
        id: meetingId,
        status: MeetingStatus.LIVE,
      },
      select: {
        id: true,
        title: true,
        description: true,
        status: true,
        scheduledAt: true,
        startedAt: true,
        endedAt: true,
        maxParticipants: true,
      },
    });

    if (!meeting) {
      throw new NotFoundException('جلسه پیدا نشد یا دیگر فعال نیست.');
    }

    return {
      meeting,
      participant,
    };
  }

  // Update a scheduled meeting
  async update(id: string, hostId: string, updateMeetingDto: UpdateMeetingDto) {
    const meeting = await this.getMeetingOrFail(id);

    this.ensureHost(meeting, hostId);
    this.ensureMeetingCanBeUpdated(meeting);

    const { title, description, scheduledAt, password, guestAccess } =
      updateMeetingDto;

    if (scheduledAt !== undefined) {
      this.validateScheduledAt(scheduledAt);
      meeting.scheduledAt = new Date(scheduledAt);
    }

    if (title !== undefined) {
      meeting.title = title;
    }

    if (description !== undefined) {
      meeting.description = description;
    }

    if (guestAccess !== undefined) {
      meeting.guestAccess = guestAccess;
    }

    if (password !== undefined) {
      meeting.passwordHash = await bcrypt.hash(password, 12);
    }

    return this.meetingRepository.save(meeting);
  }

  // Delete a scheduled meeting
  async remove(id: string, hostId: string) {
    const meeting = await this.getMeetingOrFail(id);

    this.ensureHost(meeting, hostId);
    this.ensureMeetingCanBeUpdated(meeting);

    await this.meetingRepository.remove(meeting);

    return {
      message: meetingMessages.DELETE_SUCCESS,
    };
  }

  // Start a meeting and register its host as a participant
  async startMeeting(id: string, hostId: string) {
    return this.dataSource.transaction(async (manager) => {
      const meetingRepository = manager.getRepository(Meeting);
      const participantRepository = manager.getRepository(Participant);

      const meeting = await meetingRepository.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!meeting) {
        throw new NotFoundException(meetingMessages.NOT_FOUND);
      }

      this.ensureHost(meeting, hostId);

      if (meeting.status !== MeetingStatus.SCHEDULED) {
        throw new BadRequestException(meetingMessages.ONLY_SCHEDULED_CAN_START);
      }

      let participant = await participantRepository.findOne({
        where: {
          meetingId: meeting.id,
          userId: hostId,
        },
      });

      if (participant) {
        participant.role = ParticipantRole.HOST;
        participant.status = ParticipantStatus.JOINED;
        participant.joinedAt = new Date();
        participant.leftAt = null;
      } else {
        participant = participantRepository.create({
          meetingId: meeting.id,
          userId: hostId,
          role: ParticipantRole.HOST,
          status: ParticipantStatus.JOINED,
          joinedAt: new Date(),
        });
      }

      await participantRepository.save(participant);

      meeting.status = MeetingStatus.LIVE;
      meeting.startedAt = new Date();

      await meetingRepository.save(meeting);

      return {
        message: meetingMessages.START_SUCCESS,
        meeting,
      };
    });
  }

  // End a live meeting and mark all active participants as left
  async endMeeting(id: string, hostId: string) {
    return this.dataSource.transaction(async (manager) => {
      const meetingRepository = manager.getRepository(Meeting);
      const participantRepository = manager.getRepository(Participant);

      const meeting = await meetingRepository.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!meeting) {
        throw new NotFoundException(meetingMessages.NOT_FOUND);
      }

      this.ensureHost(meeting, hostId);

      if (meeting.status !== MeetingStatus.LIVE) {
        throw new BadRequestException(meetingMessages.ONLY_LIVE_CAN_END);
      }

      const endedAt = new Date();

      await participantRepository.update(
        {
          meetingId: meeting.id,
          status: ParticipantStatus.JOINED,
        },
        {
          status: ParticipantStatus.LEFT,
          leftAt: endedAt,
        },
      );

      meeting.status = MeetingStatus.ENDED;
      meeting.endedAt = endedAt;

      await meetingRepository.save(meeting);

      return {
        message: meetingMessages.END_SUCCESS,
        meeting,
      };
    });
  }

  // Find a meeting or throw an exception
  private async getMeetingOrFail(id: string) {
    const meeting = await this.meetingRepository.findOne({
      where: { id },
    });

    if (!meeting) {
      throw new NotFoundException(meetingMessages.NOT_FOUND);
    }

    return meeting;
  }

  // Ensure that the authenticated user is the meeting host
  private ensureHost(meeting: Meeting, hostId: string) {
    if (meeting.hostId !== hostId) {
      throw new ForbiddenException(meetingMessages.UPDATE_FORBIDDEN);
    }
  }

  // Ensure that the meeting is still editable
  private ensureMeetingCanBeUpdated(meeting: Meeting) {
    if (meeting.status !== MeetingStatus.SCHEDULED) {
      throw new BadRequestException(meetingMessages.ONLY_SCHEDULED_CAN_UPDATE);
    }
  }

  // Validate scheduled meeting time
  private validateScheduledAt(scheduledAt?: string) {
    if (scheduledAt && new Date(scheduledAt).getTime() <= Date.now()) {
      throw new BadRequestException(
        meetingMessages.SCHEDULED_AT_MUST_BE_FUTURE,
      );
    }
  }
}
