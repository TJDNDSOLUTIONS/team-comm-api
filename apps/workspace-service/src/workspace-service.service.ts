import { Injectable } from '@nestjs/common';

@Injectable()
export class WorkspaceServiceService {
  getHello(): string {
    return 'Hello World!';
  }

  createWorkspace(name: string) {
    return {
      id: `workspace-${Date.now()}`,
      name,
      createdAt: new Date().toISOString(),
    };
  }

  ping(): string {
    return 'pong from workspace-service';
  }
}
