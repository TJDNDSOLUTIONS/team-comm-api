import { CanActivate, ExecutionContext, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom } from 'rxjs';

@Injectable()
export class AuthGuard implements CanActivate {
    constructor(@Inject('AUTH_SERVICE') private readonly authClient: ClientProxy) { }

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const request = context.switchToHttp().getRequest();
        const authHeader: string | undefined = request.headers['authorization'];

        if (!authHeader?.startsWith('Bearer ')) {
            throw new UnauthorizedException('Missing bearer token');
        }
        const token = authHeader.slice('Bearer '.length);

        try {
            const user = await firstValueFrom(this.authClient.send('auth.validateToken', token));
            request.user = user; // { id, email, displayName } — available in controllers via @Req()
            return true;
        } catch {
            throw new UnauthorizedException('Invalid or expired token');
        }
    }
}




// Every protected route costs one extra Redis round-trip to auth-service for validation — fine at this scale, and it's the correct tradeoff for a real microservices setup (workspace-service never needs to know how tokens work). If this ever becomes a bottleneck, the fix is verifying the JWT signature locally on the gateway with the shared secret instead of RPC — but don't optimize for that until you actually measure it as a problem.