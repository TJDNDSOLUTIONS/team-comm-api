import { Controller, Get } from '@nestjs/common';
import { MessagePattern } from '@nestjs/microservices';
import { WorkspaceServiceService } from './workspace-service.service';

@Controller()
export class WorkspaceServiceController {
  constructor(
    private readonly workspaceServiceService: WorkspaceServiceService,
  ) {}

  @Get()
  getHello(): string {
    return this.workspaceServiceService.getHello();
  }

  @MessagePattern('workspace.ping')
  ping(): string {
    return this.workspaceServiceService.ping();
  }
}
