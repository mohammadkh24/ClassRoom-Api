import {
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
  ForbiddenException,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';

import { LiveKitService } from './livekit.service';

import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import {
  GuestAuthGuard,
  GuestAuthenticatedRequest,
} from '../../common/guards/guest-auth.guard';

import { liveKitMessages } from '../../common/enums/messages.enum';

interface AuthenticatedRequest extends Request {
  user: {
    userId: string;
    role: string;
  };
}

@ApiTags('LiveKit')
@Controller('meetings/:meetingId/livekit')
export class LiveKitController {
  constructor(private readonly liveKitService: LiveKitService) {}

  @Post('token')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Generate LiveKit access token for a user',
  })
  createUserToken(
    @Param('meetingId', ParseUUIDPipe) meetingId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.liveKitService.createUserToken(meetingId, req.user.userId);
  }

  @Post('guest-token')
  @UseGuards(GuestAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Generate LiveKit access token for a guest',
  })
  createGuestToken(
    @Param('meetingId', ParseUUIDPipe) meetingId: string,
    @Req() req: GuestAuthenticatedRequest,
  ) {
    if (req.guest.meetingId !== meetingId) {
      throw new ForbiddenException(liveKitMessages.MEETING_ACCESS_DENIED);
    }

    return this.liveKitService.createGuestToken(
      meetingId,
      req.guest.guestId,
      req.guest.guestName,
    );
  }
}
