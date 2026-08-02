import { Controller, Get, Inject } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom } from 'rxjs';
import { AppService } from './app.service';

@Controller()
export class AppController {
  constructor(
    private readonly appService: AppService,
    @Inject('AUTH_SERVICE') private readonly authClient: ClientProxy,
    @Inject('WORKSPACE_SERVICE') private readonly workspaceClient: ClientProxy,
  ) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Get('ping-auth')
  async pingAuth() {
    return firstValueFrom(this.authClient.send('auth.ping', {}));
  }

  @Get('ping-workspace')
  async pingWorkspace() {
    return firstValueFrom(this.workspaceClient.send('workspace.ping', {}));
  }
}
