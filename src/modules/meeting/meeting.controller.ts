import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';

import { MeetingService } from './meeting.service';
import { CreateMeetingDto } from './dto/create-meeting.dto';
import { UpdateMeetingDto } from './dto/update-meeting.dto';
import { MeetingQueryDto } from './dto/meeting-query.dto';

import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';

interface AuthenticatedRequest extends Request {
  user: {
    userId: string;
    role: string;
  };
}

@ApiTags('Meetings')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('meetings')
export class MeetingController {
  constructor(private readonly meetingService: MeetingService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new meeting' })
  create(
    @Req() req: AuthenticatedRequest,
    @Body() createMeetingDto: CreateMeetingDto,
  ) {
    return this.meetingService.create(req.user.userId, createMeetingDto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all hosted meetings' })
  findAll(@Req() req: AuthenticatedRequest, @Query() query: MeetingQueryDto) {
    return this.meetingService.findAll(req.user.userId, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get meeting details' })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.meetingService.findOne(id, req.user.userId);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a scheduled meeting' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
    @Body() updateMeetingDto: UpdateMeetingDto,
  ) {
    return this.meetingService.update(id, req.user.userId, updateMeetingDto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a scheduled meeting' })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.meetingService.remove(id, req.user.userId);
  }

  @Patch(':id/start')
  @ApiOperation({ summary: 'Start a scheduled meeting' })
  startMeeting(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.meetingService.startMeeting(id, req.user.userId);
  }

  @Patch(':id/end')
  @ApiOperation({ summary: 'End a live meeting' })
  endMeeting(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.meetingService.endMeeting(id, req.user.userId);
  }
}
