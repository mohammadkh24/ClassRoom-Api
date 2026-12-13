import {
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';

import { InjectRepository } from '@nestjs/typeorm';
import { JwtService } from '@nestjs/jwt';

import { IsNull, Repository } from 'typeorm';
import { Namespace, Socket } from 'socket.io';

import { ChatService } from './chat.service';

import { Participant } from '../participant/entities/participant.entity';
import { Meeting } from '../meeting/entities/meeting.entity';

import { ParticipantStatus } from '../participant/enums/participant-status.enum';
import { MeetingStatus } from '../meeting/enums/meeting-status.enum';

import { GuestSessionService } from '../guest-session/guest-session.service';

type ChatIdentity =
  | {
      type: 'USER';
      userId: string;
      token: string;
    }
  | {
      type: 'GUEST';
      participantId: string;
      guestId: string;
      meetingId: string;
      guestName: string;
      token: string;
    };

@WebSocketGateway({
  namespace: '/classroom',
  cors: {
    origin: true,
    credentials: true,
  },
})
export class ChatGateway implements OnGatewayDisconnect {
  @WebSocketServer()
  server: Namespace;

  constructor(
    private readonly chatService: ChatService,
    private readonly jwtService: JwtService,
    private readonly guestSessionService: GuestSessionService,

    @InjectRepository(Participant)
    private readonly participantRepository: Repository<Participant>,

    @InjectRepository(Meeting)
    private readonly meetingRepository: Repository<Meeting>,
  ) {}

  private getToken(client: Socket): string | null {
    const authToken = client.handshake.auth?.token;

    if (typeof authToken === 'string' && authToken.trim()) {
      return authToken.trim();
    }

    const authorization = client.handshake.headers.authorization;

    if (typeof authorization === 'string') {
      return authorization.replace(/^Bearer\s+/i, '').trim() || null;
    }

    return null;
  }

  private async authenticate(client: Socket): Promise<ChatIdentity> {
    const token = this.getToken(client);

    if (!token) {
      throw new Error('توکن احراز هویت ارسال نشده است.');
    }

    // Regular user authentication
    try {
      const payload = await this.jwtService.verifyAsync<{
        sub?: string;
      }>(token);

      if (payload?.sub) {
        return {
          type: 'USER',
          userId: payload.sub,
          token,
        };
      }
    } catch {
      // If it is not a user JWT, check whether it is a guest token.
    }

    // Guest authentication
    const guest = await this.guestSessionService.validateToken(token);

    if (!guest) {
      throw new Error('توکن نامعتبر یا منقضی شده است.');
    }

    return {
      type: 'GUEST',
      participantId: guest.participantId,
      guestId: guest.guestId,
      meetingId: guest.meetingId,
      guestName: guest.guestName ?? 'کاربر مهمان',
      token,
    };
  }

  private async authorizeMeeting(
    identity: ChatIdentity,
    meetingId: string,
  ): Promise<Participant> {
    const meeting = await this.meetingRepository.findOne({
      where: {
        id: meetingId,
        status: MeetingStatus.LIVE,
      },
    });

    if (!meeting) {
      throw new Error('جلسه فعال نیست یا وجود ندارد.');
    }

    if (identity.type === 'GUEST' && identity.meetingId !== meetingId) {
      throw new Error('شما عضو این جلسه نیستید.');
    }

    // Revalidate guest token on every authorization.
    if (identity.type === 'GUEST') {
      await this.guestSessionService.validateToken(identity.token);
    }

    const participant = await this.participantRepository.findOne({
      where: {
        meetingId,
        status: ParticipantStatus.JOINED,
        leftAt: IsNull(),
        ...(identity.type === 'USER'
          ? { userId: identity.userId }
          : { id: identity.participantId }),
      },
      relations: {
        user: true,
      },
    });

    if (!participant) {
      throw new Error('شما عضو فعال این جلسه نیستید.');
    }

    return participant;
  }

  private getRoomName(meetingId: string): string {
    return `meeting:${meetingId}`;
  }

  private emitError(client: Socket, message: string): void {
    client.emit('chat:error', { message });
  }

  @SubscribeMessage('chat:join')
  async handleJoin(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { meetingId?: string },
  ): Promise<void> {
    try {
      const meetingId = payload?.meetingId;

      if (!meetingId) {
        throw new Error('شناسه جلسه ارسال نشده است.');
      }

      const identity = await this.authenticate(client);

      const participant = await this.authorizeMeeting(identity, meetingId);

      // Leave previous room if this socket joins another meeting.
      const previousMeetingId = client.data.meetingId as string | undefined;

      if (previousMeetingId && previousMeetingId !== meetingId) {
        await client.leave(this.getRoomName(previousMeetingId));
        await this.clearRoomIfEmpty(previousMeetingId);
      }

      client.data.identity = identity;
      client.data.meetingId = meetingId;

      await client.join(this.getRoomName(meetingId));

      const history = this.chatService.getMessages(meetingId);

      client.emit('chat:history', history);
    } catch (error) {
      this.emitError(
        client,
        error instanceof Error
          ? error.message
          : 'ورود به اتاق گفتگو ناموفق بود.',
      );
    }
  }

  @SubscribeMessage('chat:send')
  async handleSend(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { message?: string },
  ): Promise<void> {
    try {
      const identity = client.data.identity as ChatIdentity | undefined;

      const meetingId = client.data.meetingId as string | undefined;

      if (!identity || !meetingId) {
        throw new Error('ابتدا وارد اتاق گفتگو شوید.');
      }

      const message = payload?.message?.trim();

      if (!message) {
        throw new Error('متن پیام نمی‌تواند خالی باشد.');
      }

      if (message.length > 2000) {
        throw new Error('حداکثر طول پیام ۲۰۰۰ کاراکتر است.');
      }

      const participant = await this.authorizeMeeting(identity, meetingId);

      const chatMessage = this.chatService.addMessage({
        meetingId,
        senderId: identity.type === 'USER' ? identity.userId : identity.guestId,
        senderName:
          identity.type === 'USER'
            ? participant.user?.name || 'عضو جلسه'
            : participant.guestName || identity.guestName || 'مهمان',
        senderType: identity.type,
        message,
      });

      this.server
        .to(this.getRoomName(meetingId))
        .emit('chat:message', chatMessage);
    } catch (error) {
      this.emitError(
        client,
        error instanceof Error ? error.message : 'ارسال پیام ناموفق بود.',
      );
    }
  }

  @SubscribeMessage('chat:leave')
  async handleLeave(@ConnectedSocket() client: Socket): Promise<void> {
    const meetingId = client.data.meetingId as string | undefined;

    if (!meetingId) return;

    await client.leave(this.getRoomName(meetingId));

    delete client.data.meetingId;
    delete client.data.identity;

    await this.clearRoomIfEmpty(meetingId);
  }

  async handleDisconnect(client: Socket): Promise<void> {
    const meetingId = client.data.meetingId as string | undefined;

    if (!meetingId) return;

    await this.clearRoomIfEmpty(meetingId);
  }

  private async clearRoomIfEmpty(meetingId: string): Promise<void> {
    const sockets = await this.server
      .in(this.getRoomName(meetingId))
      .fetchSockets();

    if (sockets.length === 0) {
      this.chatService.clearMessages(meetingId);
    }
  }
}
