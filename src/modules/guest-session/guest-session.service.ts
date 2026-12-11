import { Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomBytes, randomUUID } from 'crypto';
import { Repository } from 'typeorm';

import { Participant } from '../participant/entities/participant.entity';
import { ParticipantStatus } from '../participant/enums/participant-status.enum';
import { MeetingStatus } from '../meeting/enums/meeting-status.enum';

@Injectable()
export class GuestSessionService {
  constructor(
    @InjectRepository(Participant)
    private readonly participantRepository: Repository<Participant>,
  ) {}

  createCredentials() {
    const guestId = randomUUID();
    const guestToken = randomBytes(32).toString('hex');

    const guestTokenHash = createHash('sha256')
      .update(guestToken)
      .digest('hex');

    return { guestId, guestToken, guestTokenHash };
  }

  async validateToken(token: string) {
    if (!token || !/^[a-f0-9]{64}$/i.test(token)) {
      throw new UnauthorizedException('توکن مهمان نامعتبر یا منقضی شده است.');
    }

    const guestTokenHash = createHash('sha256').update(token).digest('hex');

    const participant = await this.participantRepository
      .createQueryBuilder('participant')
      .addSelect('participant.guestTokenHash')
      .innerJoin('participant.meeting', 'meeting')
      .where('participant.guestTokenHash = :guestTokenHash', {
        guestTokenHash,
      })
      .andWhere('participant.status = :status', {
        status: ParticipantStatus.JOINED,
      })
      .andWhere('meeting.status NOT IN (:...blockedStatuses)', {
        blockedStatuses: [MeetingStatus.ENDED, MeetingStatus.CANCELLED],
      })
      .getOne();

    if (!participant || !participant.guestId) {
      throw new UnauthorizedException('توکن مهمان نامعتبر یا منقضی شده است.');
    }

    return {
      participantId: participant.id,
      guestId: participant.guestId,
      meetingId: participant.meetingId,
      guestName: participant.guestName,
      role: participant.role,
    };
  }
}
