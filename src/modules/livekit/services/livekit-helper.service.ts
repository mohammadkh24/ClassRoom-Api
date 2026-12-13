import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AccessToken } from 'livekit-server-sdk';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Meeting } from '../../meeting/entities/meeting.entity';
import { MeetingStatus } from '../../meeting/enums/meeting-status.enum';
import { liveKitMessages } from '../../../common/enums/messages.enum';

@Injectable()
export class LiveKitHelperService {
  constructor(
    private readonly configService: ConfigService,
    @InjectRepository(Meeting)
    private readonly meetingRepository: Repository<Meeting>,
  ) {}

  async getLiveMeeting(meetingId: string) {
    const meeting = await this.meetingRepository.findOne({
      where: { id: meetingId },
      select: { id: true, roomName: true, status: true },
    });

    if (!meeting) {
      throw new NotFoundException(liveKitMessages.MEETING_NOT_FOUND);
    }

    if (meeting.status !== MeetingStatus.LIVE) {
      throw new BadRequestException(liveKitMessages.MEETING_NOT_LIVE);
    }

    return meeting;
  }

  async generateToken(params: {
    roomName: string;
    identity: string;
    participantName: string;
  }) {
    const apiKey = this.configService.getOrThrow<string>('LIVEKIT_API_KEY');

    const apiSecret =
      this.configService.getOrThrow<string>('LIVEKIT_API_SECRET');

    const serverUrl = this.configService.getOrThrow<string>('LIVEKIT_URL');

    const accessToken = new AccessToken(apiKey, apiSecret, {
      identity: params.identity,
      name: params.participantName,
      ttl: '1h',
    });

    accessToken.addGrant({
      roomJoin: true,
      room: params.roomName,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
    });

    return {
      serverUrl,
      roomName: params.roomName,
      token: await accessToken.toJwt(),
    };
  }
}
