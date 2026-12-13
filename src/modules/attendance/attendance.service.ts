import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';

import { Attendance } from './entities/attendance.entity';
import { AttendanceHelperService } from './services/attendance-helper.service';

@Injectable()
export class AttendanceService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly attendanceHelperService: AttendanceHelperService,

    @InjectRepository(Attendance)
    private readonly attendanceRepository: Repository<Attendance>,
  ) {}

  async recordJoin(
    meetingId: string,
    participantId: string,
    joinedAt: Date = new Date(),
  ) {
    return this.dataSource.transaction(async (manager) => {
      return this.attendanceHelperService.findOrCreate(
        manager,
        meetingId,
        participantId,
        joinedAt,
      );
    });
  }

  async recordLeave(
    meetingId: string,
    participantId: string,
    leftAt: Date = new Date(),
  ) {
    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(Attendance);

      const attendance = await repository.findOne({
        where: {
          meetingId,
          participantId,
        },
      });

      if (!attendance || attendance.leftAt) {
        return attendance;
      }

      attendance.leftAt = leftAt;
      attendance.durationSeconds =
        this.attendanceHelperService.calculateDuration(
          attendance.joinedAt,
          leftAt,
        );

      return repository.save(attendance);
    });
  }

  async findByMeeting(meetingId: string) {
    return this.attendanceRepository.find({
      where: { meetingId },
      order: { joinedAt: 'ASC' },
    });
  }

  async findByParticipant(meetingId: string, participantId: string) {
    return this.attendanceRepository.findOne({
      where: {
        meetingId,
        participantId,
      },
    });
  }
}
