import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';

import { ParticipantService } from './participant.service';
import { JoinGuestDto } from './dto/join-guest.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import {
  GuestAuthGuard,
  GuestAuthenticatedRequest,
} from '../../common/guards/guest-auth.guard';

interface AuthenticatedRequest extends Request {
  user: {
    userId: string;
    role: string;
  };
}

@ApiTags('Participants')
@Controller('meetings/:meetingId/participants')
export class ParticipantController {
  constructor(private readonly participantService: ParticipantService) {}

  @Post('join')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Join a meeting as an authenticated user' })
  join(
    @Param('meetingId', ParseUUIDPipe) meetingId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.participantService.joinMeeting(meetingId, req.user.userId);
  }

  @Post('join/guest')
  @ApiOperation({ summary: 'Join a meeting as a guest' })
  joinAsGuest(
    @Param('meetingId', ParseUUIDPipe) meetingId: string,
    @Body() dto: JoinGuestDto,
  ) {
    return this.participantService.joinAsGuest(meetingId, dto.guestName);
  }

  @Post('leave')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Leave a meeting' })
  leave(
    @Param('meetingId', ParseUUIDPipe) meetingId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.participantService.leaveMeeting(meetingId, req.user.userId);
  }

  @Post('leave/guest')
  @UseGuards(GuestAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Leave a meeting as a guest' })
  leaveAsGuest(
    @Param('meetingId', ParseUUIDPipe) meetingId: string,
    @Req() req: GuestAuthenticatedRequest,
  ) {
    if (req.guest.meetingId !== meetingId) {
      throw new ForbiddenException('شما به این جلسه دسترسی ندارید.');
    }

    return this.participantService.leaveAsGuest(meetingId, req.guest.guestId);
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get active meeting participants' })
  findAll(
    @Param('meetingId', ParseUUIDPipe) meetingId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.participantService.findAll(meetingId, req.user.userId);
  }

  @Get('guest')
  @UseGuards(GuestAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get active meeting participants as a guest' })
  findAllAsGuest(
    @Param('meetingId', ParseUUIDPipe) meetingId: string,
    @Req() req: GuestAuthenticatedRequest,
  ) {
    if (req.guest.meetingId !== meetingId) {
      throw new ForbiddenException('شما به این جلسه دسترسی ندارید.');
    }

    return this.participantService.findAllAsGuest(meetingId, req.guest.guestId);
  }

  @Delete(':participantId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Remove a participant from a meeting' })
  remove(
    @Param('meetingId', ParseUUIDPipe) meetingId: string,
    @Param('participantId', ParseUUIDPipe) participantId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.participantService.removeParticipant(
      meetingId,
      participantId,
      req.user.userId,
    );
  }
}
