import { Injectable } from '@nestjs/common';

@Injectable()
export class WorkspaceServiceService {
  getHello(): string {
    return 'Hello World!';
  }

  ping(): string {
    return 'pong from workspace-service';
  }
}
