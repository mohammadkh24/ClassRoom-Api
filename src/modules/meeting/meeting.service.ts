
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomBytes, randomUUID } from 'crypto';
import * as bcrypt from 'bcrypt';

import { Meeting } from './entities/meeting.entity';
import { CreateMeetingDto } from './dto/create-meeting.dto';
import { UpdateMeetingDto } from './dto/update-meeting.dto';
import { MeetingQueryDto } from './dto/meeting-query.dto';

import { MeetingStatus } from './enums/meeting-status.enum';
import { meetingMessages } from 'src/common/enums/messages.enum';

@Injectable()
export class MeetingService {
  constructor(
    @InjectRepository(Meeting)
    private readonly meetingRepository: Repository<Meeting>,
  ) {}

  // Create a new meeting
  async create(hostId: string, createMeetingDto: CreateMeetingDto) {
    const {
      title,
      description,
      scheduledAt,
      password,
      guestAccess,
      approvalRequired
    } = createMeetingDto;

    this.validateScheduledAt(scheduledAt);

    const roomName = `meeting-${randomUUID()}`;
    const joinCode = randomBytes(4).toString('hex').toUpperCase();

    const passwordHash = password
      ? await bcrypt.hash(password, 12)
      : null;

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
      approvalRequired: approvalRequired ?? false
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

  // Update a scheduled meeting
  async update(
    id: string,
    hostId: string,
    updateMeetingDto: UpdateMeetingDto,
  ) {
    const meeting = await this.getMeetingOrFail(id);

    this.ensureHost(meeting, hostId);
    this.ensureMeetingCanBeUpdated(meeting);

    const {
      title,
      description,
      scheduledAt,
      password,
      guestAccess,
    } = updateMeetingDto;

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
      throw new ForbiddenException(
        meetingMessages.UPDATE_FORBIDDEN,
      );
    }
  }

  // Ensure that the meeting is still editable
  private ensureMeetingCanBeUpdated(meeting: Meeting) {
    if (meeting.status !== MeetingStatus.SCHEDULED) {
      throw new BadRequestException(
        meetingMessages.ONLY_SCHEDULED_CAN_UPDATE,
      );
    }
  }

  // Validate scheduled meeting time
  private validateScheduledAt(scheduledAt?: string) {
    if (
      scheduledAt &&
      new Date(scheduledAt).getTime() <= Date.now()
    ) {
      throw new BadRequestException(
        meetingMessages.SCHEDULED_AT_MUST_BE_FUTURE,
      );
    }
  }
}
