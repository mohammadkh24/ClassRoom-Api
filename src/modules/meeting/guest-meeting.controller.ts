import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import {
  GuestAuthGuard,
  GuestAuthenticatedRequest,
} from '../../common/guards/guest-auth.guard';
import { MeetingService } from './meeting.service';

@ApiTags('Guest Meetings')
@Controller('meetings')
export class GuestMeetingController {
  constructor(private readonly meetingService: MeetingService) {}

  @Get(':id/guest')
  @UseGuards(GuestAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get meeting details as an authenticated guest' })
  findOneAsGuest(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: GuestAuthenticatedRequest,
  ) {
    return this.meetingService.findOneAsGuest(
      id,
      req.guest.guestId,
      req.guest.meetingId,
    );
  }
}
