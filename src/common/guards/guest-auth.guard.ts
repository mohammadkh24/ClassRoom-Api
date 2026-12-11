import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Request } from 'express';

import { GuestSessionService } from '../../modules/guest-session/guest-session.service';

export interface AuthenticatedGuest {
  participantId: string;
  guestId: string;
  meetingId: string;
  guestName: string | null;
  role: string;
}

export interface GuestAuthenticatedRequest extends Request {
  guest: AuthenticatedGuest;
}

@Injectable()
export class GuestAuthGuard implements CanActivate {
  constructor(private readonly guestSessionService: GuestSessionService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<GuestAuthenticatedRequest>();

    const authorization = request.headers.authorization;

    if (!authorization || !authorization.startsWith('Bearer ')) {
      throw new UnauthorizedException('توکن مهمان ارسال نشده است.');
    }

    const token = authorization.substring(7).trim();

    const guest = await this.guestSessionService.validateToken(token);

    request.guest = guest;

    return true;
  }
}
