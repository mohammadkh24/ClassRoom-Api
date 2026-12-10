
import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';

import { JoinRequestService } from './join-request.service';
import { JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';

@ApiTags('Join Requests')
@Controller('meetings/:meetingId/join-requests')
export class JoinRequestController {
  constructor(
    private readonly joinRequestService: JoinRequestService,
  ) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a join request for a registered user' })
  createForUser(
    @Param('meetingId') meetingId: string,
    @Req() req: Request & { user: { userId: string } },
  ) {
    return this.joinRequestService.createForUser(
      meetingId,
      req.user.userId,
    );
  }

  @Post('guest')
  @ApiOperation({ summary: 'Create a join request for a guest' })
  createForGuest(
    @Param('meetingId') meetingId: string,
    @Body('guestName') guestName: string,
  ) {
    return this.joinRequestService.createForGuest(
      meetingId,
      guestName,
    );
  }

  @Get('pending')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get pending join requests' })
  findPending(
    @Param('meetingId') meetingId: string,
    @Req() req: Request & { user: { userId: string } },
  ) {
    return this.joinRequestService.findPending(
      meetingId,
      req.user.userId,
    );
  }

  @Patch(':requestId/approve')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Approve a join request' })
  approve(
    @Param('meetingId') meetingId: string,
    @Param('requestId') requestId: string,
    @Req() req: Request & { user: { userId: string } },
  ) {
    return this.joinRequestService.approve(
      meetingId,
      requestId,
      req.user.userId,
    );
  }

  @Patch(':requestId/reject')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Reject a join request' })
  reject(
    @Param('meetingId') meetingId: string,
    @Param('requestId') requestId: string,
    @Req() req: Request & { user: { userId: string } },
  ) {
    return this.joinRequestService.reject(
      meetingId,
      requestId,
      req.user.userId,
    );
  }
}
