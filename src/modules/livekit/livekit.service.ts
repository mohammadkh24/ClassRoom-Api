
import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Meeting } from '../meeting/entities/meeting.entity';
import { Participant } from '../participant/entities/participant.entity';
import { ParticipantStatus } from '../participant/enums/participant-status.enum';
import { User } from '../user/entities/user.entity';

import { liveKitMessages } from '../../common/enums/messages.enum';
import { LiveKitHelperService } from './services/livekit-helper.service';

@Injectable()
export class LiveKitService {
  constructor(
    @InjectRepository(Meeting)
    private readonly meetingRepository: Repository<Meeting>,

    @InjectRepository(Participant)
    private readonly participantRepository: Repository<Participant>,

    @InjectRepository(User)
    private readonly userRepository: Repository<User>,

    private readonly liveKitHelperService: LiveKitHelperService,
  ) {}

  async createUserToken(meetingId: string, userId: string) {
    const meeting =
      await this.liveKitHelperService.getLiveMeeting(meetingId);

    const participant = await this.participantRepository.findOne({
      where: {
        meetingId,
        userId,
        status: ParticipantStatus.JOINED,
      },
      select: {
        id: true,
      },
    });

    if (!participant) {
      throw new ForbiddenException(
        liveKitMessages.NOT_ACTIVE_PARTICIPANT,
      );
    }

    const user = await this.userRepository.findOne({
      where: { id: userId },
      select: {
        id: true,
        name: true,
      },
    });

    if (!user) {
      throw new NotFoundException(liveKitMessages.USER_NOT_FOUND);
    }

    return this.liveKitHelperService.generateToken({
      roomName: meeting.roomName,
      identity: `user:${user.id}`,
      participantName: user.name,
    });
  }

  async createGuestToken(
    meetingId: string,
    guestId: string,
    guestName: string | null,
  ) {
    const meeting =
      await this.liveKitHelperService.getLiveMeeting(meetingId);

    const participant = await this.participantRepository.findOne({
      where: {
        meetingId,
        guestId,
        status: ParticipantStatus.JOINED,
      },
      select: {
        id: true,
      },
    });

    if (!participant) {
      throw new ForbiddenException(
        liveKitMessages.NOT_ACTIVE_PARTICIPANT,
      );
    }

    return this.liveKitHelperService.generateToken({
      roomName: meeting.roomName,
      identity: `guest:${guestId}`,
      participantName: guestName ?? 'Guest',
    });
  }
}
