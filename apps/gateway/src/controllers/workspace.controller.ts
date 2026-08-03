import { Body, Controller, Delete, Get, Inject, Param, Post, Req, UseGuards } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom } from 'rxjs';
import { Request } from 'express';
import { AuthGuard } from '../guards/auth.guard';


@UseGuards(AuthGuard)
@Controller('organizations')
export class WorkspaceController {
    constructor(@Inject('WORKSPACE_SERVICE') private readonly workspaceClient: ClientProxy) { }

    private userId(req: Request): string {
        return (req as any).user.id;
    }

    @Post()
    create(@Body() body: { name: string; slug: string }, @Req() req: Request) {
        return firstValueFrom(
            this.workspaceClient.send('workspace.create', { ...body, createdBy: this.userId(req) }),
        );
    }

    @Get('mine')
    mine(@Req() req: Request) {
        return firstValueFrom(this.workspaceClient.send('workspace.myOrganizations', this.userId(req)));
    }

    @Get(':id')
    getOne(@Param('id') id: string, @Req() req: Request) {
        return firstValueFrom(
            this.workspaceClient.send('workspace.get', { organizationId: id, requestingUserId: this.userId(req) }),
        );
    }

    @Get(':id/members')
    listMembers(@Param('id') id: string, @Req() req: Request) {
        return firstValueFrom(
            this.workspaceClient.send('workspace.members.list', {
                organizationId: id,
                requestingUserId: this.userId(req),
            }),
        );
    }

    @Post(':id/invite')
    invite(@Param('id') id: string, @Body() body: { email: string; role?: string }, @Req() req: Request) {
        return firstValueFrom(
            this.workspaceClient.send('workspace.members.invite', {
                organizationId: id,
                email: body.email,
                role: body.role,
                invitedBy: this.userId(req),
            }),
        );
    }

    @Post('invites/accept')
    acceptInvite(@Body() body: { token: string }, @Req() req: Request) {
        return firstValueFrom(
            this.workspaceClient.send('workspace.invite.accept', {
                token: body.token,
                acceptedByUserId: this.userId(req),
                acceptedByEmail: (req as any).user.email,
            }),
        );
    }

    @Delete(':id/members/:userId')
    removeMember(@Param('id') id: string, @Param('userId') targetUserId: string, @Req() req: Request) {
        return firstValueFrom(
            this.workspaceClient.send('workspace.members.remove', {
                organizationId: id,
                targetUserId,
                requestingUserId: this.userId(req),
            }),
        );
    }
}