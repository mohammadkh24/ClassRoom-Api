
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';

import { JoinRequestService } from './join-request.service';
import { JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { CreateGuestJoinRequestDto } from './dto/create-guest-join-request.dto';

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
    @Param('meetingId', new ParseUUIDPipe({ version: '4' }))
    meetingId: string,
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
    @Param('meetingId', new ParseUUIDPipe({ version: '4' }))
    meetingId: string,
    @Body() dto: CreateGuestJoinRequestDto,
  ) {
    return this.joinRequestService.createForGuest(
      meetingId,
      dto.guestName,
    );
  }

  @Get('pending')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get pending join requests' })
  findPending(
    @Param('meetingId', new ParseUUIDPipe({ version: '4' }))
    meetingId: string,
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
    @Param('meetingId', new ParseUUIDPipe({ version: '4' }))
    meetingId: string,
    @Param('requestId', new ParseUUIDPipe({ version: '4' }))
    requestId: string,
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
    @Param('meetingId', new ParseUUIDPipe({ version: '4' }))
    meetingId: string,
    @Param('requestId', new ParseUUIDPipe({ version: '4' }))
    requestId: string,
    @Req() req: Request & { user: { userId: string } },
  ) {
    return this.joinRequestService.reject(
      meetingId,
      requestId,
      req.user.userId,
    );
  }
}
