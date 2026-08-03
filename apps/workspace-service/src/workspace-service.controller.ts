import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { WorkspaceServiceService } from './workspace-service.service';
import { OrgRole } from './generated/enums';


@Controller()
export class WorkspaceServiceController {
  constructor(private readonly workspaceServiceService: WorkspaceServiceService) { }

  @MessagePattern('workspace.ping')
  ping(): string {
    return this.workspaceServiceService.ping();
  }

  @MessagePattern('workspace.create')
  create(@Payload() dto: { name: string; slug: string; createdBy: string }) {
    return this.workspaceServiceService.createOrganization(dto);
  }

  @MessagePattern('workspace.myOrganizations')
  myOrganizations(@Payload() userId: string) {
    return this.workspaceServiceService.getMyOrganizations(userId);
  }

  @MessagePattern('workspace.get')
  getOne(@Payload() payload: { organizationId: string; requestingUserId: string }) {
    return this.workspaceServiceService.getOrganization(payload.organizationId, payload.requestingUserId);
  }

  @MessagePattern('workspace.members.list')
  listMembers(@Payload() payload: { organizationId: string; requestingUserId: string }) {
    return this.workspaceServiceService.listMembers(payload.organizationId, payload.requestingUserId);
  }

  @MessagePattern('workspace.members.invite')
  invite(@Payload() dto: { organizationId: string; email: string; role?: OrgRole; invitedBy: string }) {
    return this.workspaceServiceService.inviteMember(dto);
  }

  @MessagePattern('workspace.invite.accept')
  acceptInvite(@Payload() payload: { token: string; acceptedByUserId: string; acceptedByEmail: string }) {
    return this.workspaceServiceService.acceptInvite(
      payload.token,
      payload.acceptedByUserId,
      payload.acceptedByEmail,
    );
  }

  @MessagePattern('workspace.members.remove')
  removeMember(@Payload() payload: { organizationId: string; targetUserId: string; requestingUserId: string }) {
    return this.workspaceServiceService.removeMember(
      payload.organizationId,
      payload.targetUserId,
      payload.requestingUserId,
    );
  }
}