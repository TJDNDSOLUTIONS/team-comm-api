import { Body, Controller, Get, Post } from '@nestjs/common';
import { MessagePattern } from '@nestjs/microservices';
import { WorkspaceServiceService } from './workspace-service.service';

@Controller('workspaces')
export class WorkspaceServiceController {
  constructor(
    private readonly workspaceServiceService: WorkspaceServiceService,
  ) {}

  @Get()
  getHello(): string {
    return this.workspaceServiceService.getHello();
  }

  @Post()
  createWorkspace(@Body() body: { name: string }) {
    return this.workspaceServiceService.createWorkspace(body.name);
  }

  @MessagePattern('workspace.ping')
  ping(): string {
    return this.workspaceServiceService.ping();
  }
}
