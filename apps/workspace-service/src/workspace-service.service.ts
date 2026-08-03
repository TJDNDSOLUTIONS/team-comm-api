import { Injectable, ForbiddenException, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from './global/prisma/prisma.service';
import { InviteStatus, OrgRole } from './generated/enums';
import { config } from './configs';



interface CreateOrgDto {
  name: string;
  slug: string;
  createdBy: string;
}

interface InviteMemberDto {
  organizationId: string;
  email: string;
  role?: OrgRole;
  invitedBy: string;
}

@Injectable()
export class WorkspaceServiceService {
  constructor(private readonly prisma: PrismaService) { }

  async createOrganization(dto: CreateOrgDto) {
    const existingSlug = await this.prisma.organization.findUnique({ where: { slug: dto.slug } });
    if (existingSlug) throw new ConflictException('Slug already taken');

    // Transaction: org + owner membership must succeed or fail together.
    return this.prisma.$transaction(async (tx) => {
      const org = await tx.organization.create({
        data: { name: dto.name, slug: dto.slug, createdBy: dto.createdBy },
      });

      await tx.membership.create({
        data: { organizationId: org.id, userId: dto.createdBy, role: OrgRole.OWNER },
      });

      return org;
    });
  }

  async getMyOrganizations(userId: string) {
    const memberships = await this.prisma.membership.findMany({
      where: { userId },
      include: { organization: true },
    });
    return memberships.map((m) => ({ ...m.organization, myRole: m.role }));
  }

  async getOrganization(organizationId: string, requestingUserId: string) {
    await this.assertMember(organizationId, requestingUserId);
    return this.prisma.organization.findUniqueOrThrow({ where: { id: organizationId } });
  }

  async listMembers(organizationId: string, requestingUserId: string) {
    await this.assertMember(organizationId, requestingUserId);
    return this.prisma.membership.findMany({ where: { organizationId } });
  }

  async inviteMember(dto: InviteMemberDto) {
    await this.assertRole(dto.organizationId, dto.invitedBy, [OrgRole.OWNER, OrgRole.ADMIN]);

    const token = crypto.randomBytes(24).toString('hex');
    return this.prisma.invite.create({
      data: {
        organizationId: dto.organizationId,
        email: dto.email,
        role: dto.role ?? OrgRole.MEMBER,
        token,
        invitedBy: dto.invitedBy,
        expiresAt: new Date(Date.now() + config.INVITE_TTL_MS),
      },
    });
  }

  /**
   * acceptedByUserId is resolved by the gateway before calling this — it
   * validates the accepting user's JWT and confirms their email matches
   * the invite's email, so workspace-service doesn't need to talk to
   * auth-service directly for this flow.
   */
  async acceptInvite(token: string, acceptedByUserId: string, acceptedByEmail: string) {
    const invite = await this.prisma.invite.findUnique({ where: { token } });
    if (!invite) throw new NotFoundException('Invite not found');
    if (invite.status !== InviteStatus.PENDING) throw new BadRequestException('Invite is no longer valid');
    if (invite.expiresAt < new Date()) {
      await this.prisma.invite.update({ where: { id: invite.id }, data: { status: InviteStatus.EXPIRED } });
      throw new BadRequestException('Invite has expired');
    }
    if (invite.email.toLowerCase() !== acceptedByEmail.toLowerCase()) {
      throw new ForbiddenException('This invite was issued to a different email address');
    }

    const existing = await this.prisma.membership.findUnique({
      where: { organizationId_userId: { organizationId: invite.organizationId, userId: acceptedByUserId } },
    });
    if (existing) throw new ConflictException('Already a member of this organization');

    return this.prisma.$transaction(async (tx) => {
      const membership = await tx.membership.create({
        data: { organizationId: invite.organizationId, userId: acceptedByUserId, role: invite.role },
      });
      await tx.invite.update({ where: { id: invite.id }, data: { status: InviteStatus.ACCEPTED } });
      return membership;
    });
  }

  async removeMember(organizationId: string, targetUserId: string, requestingUserId: string) {
    await this.assertRole(organizationId, requestingUserId, [OrgRole.OWNER, OrgRole.ADMIN]);

    const target = await this.prisma.membership.findUnique({
      where: { organizationId_userId: { organizationId, userId: targetUserId } },
    });
    if (!target) throw new NotFoundException('Membership not found');
    if (target.role === OrgRole.OWNER) {
      throw new ForbiddenException('Cannot remove the organization owner');
    }

    return this.prisma.membership.delete({ where: { id: target.id } });
  }

  ping(): string {
    return 'pong from workspace-service';
  }

  // ---- internal helpers ----

  private async assertMember(organizationId: string, userId: string) {
    const membership = await this.prisma.membership.findUnique({
      where: { organizationId_userId: { organizationId, userId } },
    });
    if (!membership) throw new ForbiddenException('Not a member of this organization');
    return membership;
  }

  private async assertRole(organizationId: string, userId: string, allowed: OrgRole[]) {
    const membership = await this.assertMember(organizationId, userId);
    if (!allowed.includes(membership.role)) {
      throw new ForbiddenException('Insufficient permissions for this action');
    }
    return membership;
  }
}