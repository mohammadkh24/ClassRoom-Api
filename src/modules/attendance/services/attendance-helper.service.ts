import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';

import { Attendance } from '../entities/attendance.entity';

@Injectable()
export class AttendanceHelperService {
  async findOrCreate(
    manager: EntityManager,
    meetingId: string,
    participantId: string,
    joinedAt: Date,
  ) {
    const repository = manager.getRepository(Attendance);

    let attendance = await repository.findOne({
      where: { meetingId, participantId },
    });

    if (!attendance) {
      attendance = repository.create({
        meetingId,
        participantId,
        joinedAt,
        leftAt: null,
        durationSeconds: 0,
      });
    } else {
      attendance.joinedAt = joinedAt;
      attendance.leftAt = null;
      attendance.durationSeconds = 0;
    }

    return repository.save(attendance);
  }

  calculateDuration(joinedAt: Date, leftAt: Date): number {
    return Math.max(
      0,
      Math.floor((leftAt.getTime() - joinedAt.getTime()) / 1000),
    );
  }
}
