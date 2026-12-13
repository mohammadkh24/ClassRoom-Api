
import {
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Headers,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import {
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';
import { WebhookReceiver } from 'livekit-server-sdk';

import { WebhookService } from './webhook.service';
import { webhookMessages } from '../../common/enums/messages.enum';

interface RawBodyRequest extends Request {
  rawBody?: Buffer;
}

@ApiTags('Webhooks')
@Controller('webhooks')
export class WebhookController {
  private readonly webhookReceiver: WebhookReceiver;

  constructor(
    private readonly configService: ConfigService,
    private readonly webhookService: WebhookService,
  ) {
    this.webhookReceiver = new WebhookReceiver(
      this.configService.getOrThrow<string>('LIVEKIT_API_KEY'),
      this.configService.getOrThrow<string>('LIVEKIT_API_SECRET'),
    );
  }

  @Post('livekit')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Receive and process LiveKit webhook events',
  })
  async handleLiveKitWebhook(
    @Req() req: RawBodyRequest,
    @Headers('authorization') authorization?: string,
  ) {
    if (!req.rawBody || !authorization) {
      throw new UnauthorizedException(
        webhookMessages.INVALID_SIGNATURE,
      );
    }

    let event;

    try {
      event = await this.webhookReceiver.receive(
        req.rawBody.toString('utf-8'),
        authorization,
      );
    } catch {
      throw new UnauthorizedException(
        webhookMessages.INVALID_SIGNATURE,
      );
    }

    return this.webhookService.handleEvent(event);
  }
}
