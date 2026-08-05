import { Module } from '@nestjs/common';
import { MessagingServiceController } from './messaging-service.controller';
import { MessagingServiceService } from './messaging-service.service';
import { PrismaModule } from './global/prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [MessagingServiceController],
  providers: [MessagingServiceService],
})
export class MessagingServiceModule {}
