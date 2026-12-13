import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Server, Socket } from 'socket.io';
import { Repository } from 'typeorm';

import { User } from '../modules/user/entities/user.entity';
import { Participant } from '../modules/participant/entities/participant.entity';
import { ParticipantStatus } from '../modules/participant/enums/participant-status.enum';
import { GuestSessionService } from '../modules/guest-session/guest-session.service';

interface SocketIdentity {
  type: 'USER' | 'GUEST';
  userId?: string;
  guestId?: string;
  guestName?: string | null;
  role: string;
}

interface AuthenticatedSocket extends Socket {
  data: {
    identity?: SocketIdentity;
    meetingId?: string;
  };
}

@WebSocketGateway({
  namespace: '/classroom',
  cors: {
    origin: '*',
  },
})
@Injectable()
export class ChatGateway
  implements OnGatewayConnection<AuthenticatedSocket>, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  constructor(
    private readonly jwtService: JwtService,
    private readonly guestSessionService: GuestSessionService,

    @InjectRepository(User)
    private readonly userRepository: Repository<User>,

    @InjectRepository(Participant)
    private readonly participantRepository: Repository<Participant>,
  ) {}

  async handleConnection(client: AuthenticatedSocket) {
    try {
      const token = this.extractToken(client);

      if (!token) {
        throw new Error('Missing token');
      }

      try {
        const payload = await this.jwtService.verifyAsync<{
          sub: string;
        }>(token);

        const user = await this.userRepository.findOne({
          where: { id: payload.sub },
          select: {
            id: true,
            role: true,
          },
        });

        if (!user) {
          throw new Error('User not found');
        }

        client.data.identity = {
          type: 'USER',
          userId: user.id,
          role: user.role,
        };
      } catch {
        const guest = await this.guestSessionService.validateToken(token);

        client.data.identity = {
          type: 'GUEST',
          guestId: guest.guestId,
          guestName: guest.guestName,
          role: guest.role,
        };
      }

      client.emit('connection:ready', {
        message: 'اتصال با موفقیت برقرار شد.',
      });
    } catch {
      client.emit('connection:error', {
        message: 'توکن احراز هویت معتبر نیست.',
      });

      client.disconnect(true);
    }
  }

  handleDisconnect(client: AuthenticatedSocket) {
    if (client.data.meetingId) {
      client
        .to(`meeting:${client.data.meetingId}`)
        .emit('participant:disconnected', {
          userId: client.data.identity?.userId ?? null,
          guestId: client.data.identity?.guestId ?? null,
        });
    }
  }

  @SubscribeMessage('meeting:join')
  async joinMeeting(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: { meetingId: string },
  ) {
    const identity = client.data.identity;

    if (!identity || !payload?.meetingId) {
      client.emit('meeting:error', {
        message: 'درخواست ورود معتبر نیست.',
      });
      return;
    }

    if (identity.type === 'GUEST') {
      const token = this.extractToken(client);

      if (!token) {
        client.emit('meeting:error', {
          message: 'توکن احراز هویت معتبر نیست.',
        });
        return;
      }

      const guest = await this.guestSessionService.validateToken(token);

      if (guest.meetingId !== payload.meetingId) {
        client.emit('meeting:error', {
          message: 'شما به این جلسه دسترسی ندارید.',
        });
        return;
      }
    } else {
      const participant = await this.participantRepository.findOne({
        where: {
          meetingId: payload.meetingId,
          userId: identity.userId,
          status: ParticipantStatus.JOINED,
        },
        select: {
          id: true,
        },
      });

      if (!participant) {
        client.emit('meeting:error', {
          message: 'شما عضو فعال این جلسه نیستید.',
        });
        return;
      }
    }

    if (client.data.meetingId) {
      await client.leave(`meeting:${client.data.meetingId}`);
    }

    const room = `meeting:${payload.meetingId}`;

    await client.join(room);
    client.data.meetingId = payload.meetingId;

    client.emit('meeting:joined', {
      meetingId: payload.meetingId,
      message: 'با موفقیت وارد جلسه شدید.',
    });
  }

  @SubscribeMessage('meeting:leave')
  async leaveMeeting(@ConnectedSocket() client: AuthenticatedSocket) {
    const meetingId = client.data.meetingId;

    if (!meetingId) {
      return;
    }

    await client.leave(`meeting:${meetingId}`);
    client.data.meetingId = undefined;

    client.emit('meeting:left', {
      meetingId,
      message: 'از جلسه خارج شدید.',
    });
  }

  @SubscribeMessage('chat:send')
  sendMessage(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: { message: string },
  ) {
    const identity = client.data.identity;
    const meetingId = client.data.meetingId;

    if (!identity || !meetingId) {
      client.emit('chat:error', {
        message: 'ابتدا باید وارد جلسه شوید.',
      });
      return;
    }

    if (
      typeof payload?.message !== 'string' ||
      !payload.message.trim() ||
      payload.message.trim().length > 2000
    ) {
      client.emit('chat:error', {
        message: 'متن پیام باید بین ۱ تا ۲۰۰۰ کاراکتر باشد.',
      });
      return;
    }

    const message = {
      meetingId,
      senderId: identity.userId ?? identity.guestId,
      senderName: identity.guestName ?? null,
      senderType: identity.type,
      message: payload.message.trim(),
      sentAt: new Date().toISOString(),
    };

    this.server.to(`meeting:${meetingId}`).emit('chat:message', message);
  }

  private extractToken(client: AuthenticatedSocket): string | null {
    const authToken = client.handshake.auth?.token;

    if (typeof authToken === 'string' && authToken.trim()) {
      return authToken.trim();
    }

    const authorization = client.handshake.headers.authorization;

    if (authorization?.startsWith('Bearer ')) {
      return authorization.slice(7).trim();
    }

    return null;
  }
}
