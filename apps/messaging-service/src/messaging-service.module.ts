import { Module } from '@nestjs/common';
import { MessagingServiceController } from './messaging-service.controller';

import { PrismaModule } from './global/prisma/prisma.module';
import { MessagingService } from './messaging-service.service';

@Module({
  imports: [PrismaModule],
  controllers: [MessagingServiceController],
  providers: [MessagingService],
})
export class MessagingServiceModule {}
