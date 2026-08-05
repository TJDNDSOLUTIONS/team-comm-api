import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from './global/prisma/prisma.service';

interface SendMessageDto {
  channelId: string;
  authorId: string;
  content: string;
  parentId?: string;
}

@Injectable()
export class MessagingService {
  constructor(private readonly prisma: PrismaService) {}

  async createChannel(dto: {
    organizationId: string;
    name: string;
    isPrivate?: boolean;
    createdBy: string;
  }) {
    return this.prisma.channel.create({
      data: {
        organizationId: dto.organizationId,
        name: dto.name,
        isPrivate: dto.isPrivate ?? false,
        createdBy: dto.createdBy,
      },
    });
  }

  async listChannels(organizationId: string) {
    return this.prisma.channel.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'asc' },
    });
  }

  async getMessageHistory(channelId: string, cursor?: string, take = 50) {
    return this.prisma.message.findMany({
      where: { channelId, parentId: null }, // top-level only; thread replies fetched separately
      orderBy: { createdAt: 'desc' },
      take,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
  }

  async createMessage(dto: SendMessageDto) {
    const channel = await this.prisma.channel.findUnique({
      where: { id: dto.channelId },
    });
    if (!channel) throw new NotFoundException('Channel not found');

    return this.prisma.message.create({
      data: {
        channelId: dto.channelId,
        authorId: dto.authorId,
        content: dto.content,
        parentId: dto.parentId,
      },
    });
  }

  async editMessage(messageId: string, authorId: string, content: string) {
    const message = await this.prisma.message.findUnique({
      where: { id: messageId },
    });
    if (!message) throw new NotFoundException('Message not found');
    if (message.authorId !== authorId)
      throw new ForbiddenException("Cannot edit another user's message");

    return this.prisma.message.update({
      where: { id: messageId },
      data: { content, editedAt: new Date() },
    });
  }

  async deleteMessage(messageId: string, authorId: string) {
    const message = await this.prisma.message.findUnique({
      where: { id: messageId },
    });
    if (!message) throw new NotFoundException('Message not found');
    if (message.authorId !== authorId)
      throw new ForbiddenException("Cannot delete another user's message");

    await this.prisma.message.delete({ where: { id: messageId } });
    return { channelId: message.channelId, messageId };
  }
}
