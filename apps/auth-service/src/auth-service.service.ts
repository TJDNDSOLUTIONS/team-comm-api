import { Injectable } from '@nestjs/common';

@Injectable()
export class AuthServiceService {
  getHello(): string {
    return 'Hello World!';
  }

  ping(): string {
    return 'pong from auth-service';
  }

  private createToken(userId: string): string {
    // Implement token creation logic here
    return `token-for-${userId}`;
  }
}
