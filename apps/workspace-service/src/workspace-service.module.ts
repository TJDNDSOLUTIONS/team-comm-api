import { Module } from '@nestjs/common';
import { WorkspaceServiceController } from './workspace-service.controller';
import { WorkspaceServiceService } from './workspace-service.service';
import { PrismaModule } from './global/prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [WorkspaceServiceController],
  providers: [WorkspaceServiceService],
})
export class WorkspaceServiceModule { }
