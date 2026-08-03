import { Body, Controller, Inject, Post, Req, UseGuards } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom } from 'rxjs';
import { Request } from 'express';
import { AuthCreateAccountDto } from 'apps/auth-service/src/dtos/auth.create-account.dto';
import { AuthLoginAccountDto } from 'apps/auth-service/src/dtos/auth.login-account.dto';
import { AuthGuard } from '../guards/auth.guard';


@Controller('auth')
export class AuthController {
    constructor(@Inject('AUTH_SERVICE') private readonly authClient: ClientProxy) { }

    private meta(req: Request) {
        return {
            ipAddress: req.ip,
            userAgent: req.headers['user-agent'],
        };
    }

    @Post('register')
    register(@Body() dto: AuthCreateAccountDto, @Req() req: Request) {
        return firstValueFrom(this.authClient.send('auth.register', { ...dto, meta: this.meta(req) }));
    }

    @Post('login')
    login(@Body() dto: AuthLoginAccountDto, @Req() req: Request) {
        return firstValueFrom(this.authClient.send('auth.login', { ...dto, meta: this.meta(req) }));
    }

    @Post('refresh')
    refresh(@Body() body: { refreshToken: string }, @Req() req: Request) {
        return firstValueFrom(
            this.authClient.send('auth.refresh', { refreshToken: body.refreshToken, meta: this.meta(req) }),
        );
    }

    @Post('logout')
    logout(@Body() body: { refreshToken: string }) {
        return firstValueFrom(this.authClient.send('auth.logout', { refreshToken: body.refreshToken }));
    }

    @UseGuards(AuthGuard)
    @Post('me')
    me(@Req() req: Request) {

        return (req as any).user;
    }
}