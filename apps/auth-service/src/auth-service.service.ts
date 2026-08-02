import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';

import { AuthCreateAccountDto } from './dtos/auth.create-account.dto';
import { AuthLoginAccountDto } from './dtos/auth.login-account.dto';
import { PrismaService } from './global/prisma/prisma.service';
import { AuthTokenType } from './generated/enums';
import { config } from './configs';

const {
  ACCESS_TOKEN_TTL,
  REFRESH_TOKEN_TTL_MS,
  MAX_FAILED_ATTEMPTS,
  LOCKOUT_DURATION_MS,
} = config;
@Injectable()
export class AuthServiceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async register(dto: AuthCreateAccountDto, meta: RequestMeta = {}) {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (existing) throw new ConflictException('Email already in use');

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const user = await this.prisma.user.create({
      data: { email: dto.email, passwordHash, displayName: dto.displayName },
    });

    // Issue an email verification token. Actually sending it (email/SMS) is
    // a separate concern — the notification service will consume an event
    // for this once it exists. For now this just creates the record.
    await this.issueAuthToken(
      user.id,
      AuthTokenType.EMAIL_VERIFICATION,
      24 * 60 * 60 * 1000,
    );

    return this.issueTokenPair(user, meta);
  }

  async login(dto: AuthLoginAccountDto, meta: RequestMeta = {}) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    // Deliberately identical error message whether the user exists or not —
    // don't leak which emails are registered via error message differences.
    const genericError = () => new UnauthorizedException('Invalid credentials');

    if (!user) {
      await this.recordLoginAttempt(null, dto.email, false, meta);
      throw genericError();
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      await this.recordLoginAttempt(user.id, dto.email, false, meta);
      throw new ForbiddenException(
        'Account temporarily locked due to repeated failed attempts',
      );
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      await this.handleFailedLogin(user.id, dto.email, meta);
      throw genericError();
    }

    await this.recordLoginAttempt(user.id, dto.email, true, meta);
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
      },
    });

    return this.issueTokenPair(user, meta);
  }

  /**
   * Refresh token rotation with reuse (theft) detection.
   * Every refresh consumes the presented token and issues a new one in the
   * same family. If a token that's already been used (usedAt is set) is
   * presented again, that means it was stolen and replayed — revoke the
   * entire family, forcing the legitimate user to log in again too.
   */
  async refresh(rawRefreshToken: string, meta: RequestMeta = {}) {
    const tokenHash = this.hashToken(rawRefreshToken);
    const stored = await this.prisma.authToken.findUnique({
      where: { token: tokenHash },
    });

    if (!stored || stored.type !== AuthTokenType.REFRESH || stored.revokedAt) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    if (stored.usedAt) {
      // Reuse detected — presume the family is compromised, kill it entirely.
      await this.prisma.authToken.updateMany({
        where: { familyId: stored.familyId },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException(
        'Refresh token reuse detected — all sessions revoked',
      );
    }

    if (stored.expiresAt < new Date()) {
      throw new UnauthorizedException('Refresh token expired');
    }

    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: stored.userId },
    });

    // Mark this one used, issue the next token in the same family.
    await this.prisma.authToken.update({
      where: { id: stored.id },
      data: { usedAt: new Date() },
    });

    return this.issueTokenPair(user, meta, stored.familyId ?? undefined);
  }

  async logout(rawRefreshToken: string) {
    const tokenHash = this.hashToken(rawRefreshToken);
    const stored = await this.prisma.authToken.findUnique({
      where: { token: tokenHash },
    });
    if (!stored) return { success: true }; // already gone, nothing to do

    // Revoke the whole family, not just this one token — a logout should
    // kill the session, not just the most recent refresh in the chain.
    await this.prisma.authToken.updateMany({
      where: { familyId: stored.familyId },
      data: { revokedAt: new Date() },
    });
    return { success: true };
  }

  async validateAccessToken(token: string) {
    try {
      const payload = this.jwt.verify<{
        sub: string;
        email: string;
        displayName: string;
      }>(token);
      return {
        id: payload.sub,
        email: payload.email,
        displayName: payload.displayName,
      };
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }
  }

  ping(): string {
    return 'pong from auth-service';
  }

  // ---- internal helpers ----

  private async handleFailedLogin(
    userId: string,
    email: string,
    meta: RequestMeta,
  ) {
    await this.recordLoginAttempt(userId, email, false, meta);
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: { failedLoginAttempts: { increment: 1 } },
    });

    if (user.failedLoginAttempts >= MAX_FAILED_ATTEMPTS) {
      await this.prisma.user.update({
        where: { id: userId },
        data: { lockedUntil: new Date(Date.now() + LOCKOUT_DURATION_MS) },
      });
    }
  }

  private async recordLoginAttempt(
    userId: string | null,
    email: string,
    success: boolean,
    meta: RequestMeta,
  ) {
    await this.prisma.loginAttempt.create({
      data: {
        userId: userId ?? undefined,
        email,
        success,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      },
    });
  }

  private async issueTokenPair(
    user: { id: string; email: string; displayName: string },
    meta: RequestMeta,
    familyId?: string,
  ) {
    const accessToken = this.jwt.sign(
      { sub: user.id, email: user.email, displayName: user.displayName },
      { expiresIn: ACCESS_TOKEN_TTL },
    );

    const rawRefreshToken = crypto.randomBytes(40).toString('hex');
    await this.issueAuthToken(
      user.id,
      AuthTokenType.REFRESH,
      REFRESH_TOKEN_TTL_MS,
      rawRefreshToken,
      familyId,
      meta,
    );

    return {
      user: { id: user.id, email: user.email, displayName: user.displayName },
      accessToken,
      refreshToken: rawRefreshToken, // raw value only ever leaves the server here, once
    };
  }

  private async issueAuthToken(
    userId: string,
    type: AuthTokenType,
    ttlMs: number,
    rawToken?: string,
    familyId?: string,
    meta?: RequestMeta,
  ) {
    const token = rawToken ?? crypto.randomBytes(32).toString('hex');
    await this.prisma.authToken.create({
      data: {
        userId,
        token: this.hashToken(token),
        type,
        familyId:
          type === AuthTokenType.REFRESH
            ? (familyId ?? crypto.randomUUID())
            : null,
        expiresAt: new Date(Date.now() + ttlMs),
      },
    });
    return token;
  }

  private hashToken(raw: string): string {
    // SHA-256, not bcrypt — this is a lookup key we need to match exactly
    // and fast, not a password needing slow, salted hashing.
    return crypto.createHash('sha256').update(raw).digest('hex');
  }
}
