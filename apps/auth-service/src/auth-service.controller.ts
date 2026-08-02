import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { AuthServiceService } from './auth-service.service';

interface RequestMeta {
  ipAddress?: string;
  userAgent?: string;
}

@Controller()
export class AuthServiceController {
  constructor(private readonly authServiceService: AuthServiceService) {}

  @MessagePattern('auth.ping')
  ping(): string {
    return this.authServiceService.ping();
  }

  @MessagePattern('auth.register')
  register(
    @Payload()
    payload: {
      email: string;
      password: string;
      displayName: string;
      meta?: RequestMeta;
    },
  ) {
    const { meta, ...dto } = payload;
    return this.authServiceService.register(dto, meta);
  }

  @MessagePattern('auth.login')
  login(
    @Payload() payload: { email: string; password: string; meta?: RequestMeta },
  ) {
    const { meta, ...dto } = payload;
    return this.authServiceService.login(dto, meta);
  }

  @MessagePattern('auth.refresh')
  refresh(@Payload() payload: { refreshToken: string; meta?: RequestMeta }) {
    return this.authServiceService.refresh(payload.refreshToken, payload.meta);
  }

  @MessagePattern('auth.logout')
  logout(@Payload() payload: { refreshToken: string }) {
    return this.authServiceService.logout(payload.refreshToken);
  }

  @MessagePattern('auth.validateToken')
  validateToken(@Payload() token: string) {
    return this.authServiceService.validateAccessToken(token);
  }
}
