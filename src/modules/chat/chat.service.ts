import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';

export interface ChatMessage {
  id: string;
  meetingId: string;
  senderId: string;
  senderName: string;
  senderType: 'USER' | 'GUEST';
  message: string;
  sentAt: string;
}

@Injectable()
export class ChatService {
  private readonly messages = new Map<string, ChatMessage[]>();

  addMessage(data: Omit<ChatMessage, 'id' | 'sentAt'>): ChatMessage {
    const message: ChatMessage = {
      ...data,
      id: randomUUID(),
      sentAt: new Date().toISOString(),
    };

    const meetingMessages = this.messages.get(data.meetingId) ?? [];

    meetingMessages.push(message);

    if (meetingMessages.length > 100) {
      meetingMessages.shift();
    }

    this.messages.set(data.meetingId, meetingMessages);

    return message;
  }

  getMessages(meetingId: string): ChatMessage[] {
    return [...(this.messages.get(meetingId) ?? [])];
  }

  clearMessages(meetingId: string): void {
    this.messages.delete(meetingId);
  }
}
