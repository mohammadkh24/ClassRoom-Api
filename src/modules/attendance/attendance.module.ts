import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Attendance } from './entities/attendance.entity';
import { AttendanceService } from './attendance.service';
import { AttendanceHelperService } from './services/attendance-helper.service';

@Module({
  imports: [TypeOrmModule.forFeature([Attendance])],
  providers: [AttendanceService, AttendanceHelperService],
  exports: [
    AttendanceService,
    AttendanceHelperService,
  ],})
export class AttendanceModule {}
