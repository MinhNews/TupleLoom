import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { LoginRequestSchema, RegisterRequestSchema } from '@tupleloom/shared';
import { z } from 'zod';
import type { AppEnv } from '../../config/env.js';
import type { IDataRepository, StoredUserRecord } from '../../repositories/types.js';
import { toUserProfile } from '../../repositories/types.js';

const REFRESH_COOKIE_NAME = 'tl_refresh_token';
const OAUTH_STATE_COOKIE = 'tl_oauth_state';
const REFRESH_TTL_DAYS = 30;

const UpdateProfileSchema = z.object({
  displayName: z.string().min(2).max(60).optional(),
  avatarUrl: z
    .string()
    .max(260_000)
    .refine(
      (val) =>
        val === '' ||
        val.startsWith('preset:') ||
        val.startsWith('https://') ||
        val.startsWith('http://') ||
        /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(val),
      { message: 'Invalid avatar format.' },
    )
    .optional(),
});

const ChangePasswordSchema = z.object({
  currentPassword: z.string().optional(),
  newPassword: z.string().min(8).max(128),
});

function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

export interface JwtPayload {
  sub: string;
  email: string;
}

export async function authenticateRequest(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<JwtPayload | null> {
  try {
    const payload = await request.jwtVerify<JwtPayload>();
    return payload;
  } catch {
    void reply.status(401).send({ error: 'Unauthorized. Please sign in.' });
    return null;
  }
}

export function registerAuthRoutes(
  app: FastifyInstance,
  repo: IDataRepository,
  env: AppEnv,
): void {
  // One-time CSRF OAuth state store (10-minute TTL) so OAuth works reliably even when
  // privacy browsers (Brave Shields / Safari) restrict cookies across localhost ports/redirects.
  const pendingOAuthStates = new Map<string, number>();

  const issueOAuthState = (reply: FastifyReply): string => {
    const now = Date.now();
    for (const [k, exp] of pendingOAuthStates.entries()) {
      if (exp < now) pendingOAuthStates.delete(k);
    }
    const state = crypto.randomBytes(20).toString('hex');
    pendingOAuthStates.set(state, now + 10 * 60 * 1000);
    reply.setCookie(OAUTH_STATE_COOKIE, state, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/api/auth',
      maxAge: 600,
    });
    return state;
  };

  const verifyOAuthState = (request: FastifyRequest, reply: FastifyReply, incoming?: string): boolean => {
    const cookieState = request.cookies[OAUTH_STATE_COOKIE];
    reply.clearCookie(OAUTH_STATE_COOKIE, { path: '/api/auth' });
    if (!incoming) return false;
    const exp = pendingOAuthStates.get(incoming);
    if (exp && exp >= Date.now()) {
      pendingOAuthStates.delete(incoming);
      return true;
    }
    return Boolean(cookieState && cookieState === incoming);
  };

  const issueSession = async (user: StoredUserRecord, reply: FastifyReply) => {
    const accessToken = app.jwt.sign(
      { sub: user.id, email: user.email },
      { expiresIn: '2h' },
    );
    const rawRefresh = crypto.randomBytes(40).toString('hex');
    const expiresAt = new Date(Date.now() + REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000);
    await repo.saveRefreshToken(hashToken(rawRefresh), user.id, expiresAt);

    reply.setCookie(REFRESH_COOKIE_NAME, rawRefresh, {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.WEB_URL.startsWith('https://'),
      path: '/api/auth',
      maxAge: REFRESH_TTL_DAYS * 24 * 60 * 60,
    });

    return {
      accessToken,
      user: toUserProfile(user),
    };
  };

  // Discover enabled auth providers (Google / GitHub active when configured in .env)
  app.get('/api/auth/providers', async () => {
    return {
      local: true,
      google: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
      github: Boolean(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET),
    };
  });

  // COEP-safe same-origin avatar proxy for allowlisted OAuth avatar CDNs (Google & GitHub)
  app.get('/api/auth/avatar', async (request, reply) => {
    const { url } = request.query as { url?: string };
    if (!url) {
      return reply.status(400).send({ error: 'Missing avatar url.' });
    }

    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      return reply.status(400).send({ error: 'Invalid avatar url.' });
    }

    const host = parsed.hostname.toLowerCase();
    const isAllowedHost =
      parsed.protocol === 'https:' &&
      (host === 'avatars.githubusercontent.com' ||
        host === 'lh3.googleusercontent.com' ||
        host.endsWith('.googleusercontent.com'));

    if (!isAllowedHost) {
      return reply.status(403).send({ error: 'Avatar host is not allowed.' });
    }

    try {
      const upstream = await fetch(parsed.toString(), {
        headers: { 'User-Agent': 'TupleLoom-Avatar-Proxy' },
      });
      if (!upstream.ok) {
        return reply.status(upstream.status).send({ error: 'Failed to load avatar.' });
      }
      const contentType = upstream.headers.get('content-type') ?? 'image/jpeg';
      const buffer = Buffer.from(await upstream.arrayBuffer());
      return reply
        .header('Content-Type', contentType)
        .header('Cache-Control', 'public, max-age=86400')
        .header('Cross-Origin-Resource-Policy', 'same-origin')
        .send(buffer);
    } catch {
      return reply.status(502).send({ error: 'Avatar upstream unreachable.' });
    }
  });

  // Register with Email + Password
  app.post('/api/auth/register', async (request, reply) => {
    const parsed = RegisterRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Invalid registration input',
        details: parsed.error.flatten().fieldErrors,
      });
    }

    const existing = await repo.findUserByEmail(parsed.data.email);
    if (existing) {
      return reply.status(409).send({ error: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    const user = await repo.createUser({
      email: parsed.data.email,
      displayName: parsed.data.displayName,
      passwordHash,
    });

    const session = await issueSession(user, reply);
    return reply.status(201).send(session);
  });

  // Login with Email + Password
  app.post('/api/auth/login', async (request, reply) => {
    const parsed = LoginRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Please provide a valid email and password.' });
    }

    const user = await repo.findUserByEmail(parsed.data.email);
    if (!user || !user.passwordHash) {
      return reply.status(401).send({ error: 'Invalid email or password.' });
    }

    const ok = await bcrypt.compare(parsed.data.password, user.passwordHash);
    if (!ok) {
      return reply.status(401).send({ error: 'Invalid email or password.' });
    }

    return issueSession(user, reply);
  });

  // Refresh Access Token using HttpOnly cookie (with token rotation)
  app.post('/api/auth/refresh', async (request, reply) => {
    const rawCookie = request.cookies[REFRESH_COOKIE_NAME];
    if (!rawCookie) {
      return reply.status(401).send({ error: 'No refresh token present.' });
    }

    const tokenHash = hashToken(rawCookie);
    const stored = await repo.findRefreshToken(tokenHash);
    if (!stored || new Date(stored.expiresAt).getTime() < Date.now()) {
      if (stored) await repo.deleteRefreshToken(tokenHash);
      return reply.status(401).send({ error: 'Refresh token expired or invalid.' });
    }

    await repo.deleteRefreshToken(tokenHash);
    const user = await repo.findUserById(stored.userId);
    if (!user) {
      return reply.status(401).send({ error: 'User no longer exists.' });
    }

    return issueSession(user, reply);
  });

  // Logout & revoke Refresh Token
  app.post('/api/auth/logout', async (request, reply) => {
    const rawCookie = request.cookies[REFRESH_COOKIE_NAME];
    if (rawCookie) {
      await repo.deleteRefreshToken(hashToken(rawCookie));
    }
    reply.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/auth' });
    return { ok: true };
  });

  // Current authenticated user profile
  app.get('/api/auth/me', async (request, reply) => {
    const payload = await authenticateRequest(request, reply);
    if (!payload) return;
    const user = await repo.findUserById(payload.sub);
    if (!user) {
      return reply.status(404).send({ error: 'User not found.' });
    }
    return { user: toUserProfile(user) };
  });

  // Update Profile
  app.patch('/api/auth/profile', async (request, reply) => {
    const payload = await authenticateRequest(request, reply);
    if (!payload) return;
    const parsed = UpdateProfileSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid profile fields.' });
    }
    const updated = await repo.updateUser(payload.sub, {
      displayName: parsed.data.displayName,
      avatarUrl: parsed.data.avatarUrl === '' ? undefined : parsed.data.avatarUrl,
    });
    if (!updated) return reply.status(404).send({ error: 'User not found.' });
    return { user: toUserProfile(updated) };
  });

  // Change / Set Password
  app.post('/api/auth/change-password', async (request, reply) => {
    const payload = await authenticateRequest(request, reply);
    if (!payload) return;
    const parsed = ChangePasswordSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'New password must be at least 8 characters.' });
    }
    const user = await repo.findUserById(payload.sub);
    if (!user) return reply.status(404).send({ error: 'User not found.' });

    if (user.passwordHash) {
      if (!parsed.data.currentPassword) {
        return reply.status(400).send({ error: 'Current password is required.' });
      }
      const matches = await bcrypt.compare(parsed.data.currentPassword, user.passwordHash);
      if (!matches) {
        return reply.status(401).send({ error: 'Current password is incorrect.' });
      }
    }

    const nextHash = await bcrypt.hash(parsed.data.newPassword, 10);
    await repo.updateUser(user.id, { passwordHash: nextHash });
    return { ok: true };
  });

  // =========================================================================
  // OAuth2 Helper: Find or Create User with automatic Email Account Linking
  // =========================================================================
  const handleOAuthIdentity = async (
    provider: 'google' | 'github',
    providerAccountId: string,
    email: string,
    displayName: string,
    avatarUrl: string | undefined,
    reply: FastifyReply,
  ) => {
    let user = await repo.findUserByOAuth(provider, providerAccountId);
    if (!user) {
      const byEmail = await repo.findUserByEmail(email);
      if (byEmail) {
        // Automatic account linking when email matches an existing TupleLoom account
        user = await repo.linkOAuthAccount(byEmail.id, {
          provider,
          providerAccountId,
          avatarUrl,
        });
      } else {
        user = await repo.createUser({
          email,
          displayName: displayName || email.split('@')[0] || 'Developer',
          avatarUrl,
          oauthLink: { provider, providerAccountId, avatarUrl },
        });
      }
    } else if (avatarUrl) {
      // Keep the provider's original avatar URL saved so the user can always switch back to it
      const withProviderAvatar = await repo.linkOAuthAccount(user.id, {
        provider,
        providerAccountId,
        avatarUrl,
      });
      if (withProviderAvatar) user = withProviderAvatar;
    }
    if (user && avatarUrl) {
      const hasCustomAvatar =
        Boolean(user.avatarUrl) &&
        !user.avatarUrl!.includes('googleusercontent.com') &&
        !user.avatarUrl!.includes('githubusercontent.com');
      if (!hasCustomAvatar && user.avatarUrl !== avatarUrl) {
        const refreshedUser = await repo.updateUser(user.id, { avatarUrl });
        if (refreshedUser) user = refreshedUser;
      }
    }
    if (!user) {
      return reply.redirect(`${env.WEB_URL}/?auth_error=account_creation_failed`);
    }
    const session = await issueSession(user, reply);
    return reply.redirect(
      `${env.WEB_URL}/app?auth_token=${encodeURIComponent(session.accessToken)}`,
    );
  };

  // =========================================================================
  // Google OAuth2 Authorization Code Flow
  // =========================================================================
  app.get('/api/auth/google', async (_request, reply) => {
    if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
      return reply.status(501).send({
        error: 'Google OAuth2 is not configured yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to apps/api/.env.',
      });
    }
    const state = issueOAuthState(reply);

    const params = new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID,
      redirect_uri: `${env.API_URL}/api/auth/google/callback`,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      prompt: 'select_account',
    });
    return reply.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
  });

  app.get('/api/auth/google/callback', async (request, reply) => {
    const query = request.query as { code?: string; state?: string; error?: string };

    if (query.error || !query.code || !verifyOAuthState(request, reply, query.state)) {
      app.log.warn({ query }, 'Google OAuth state/error validation failed');
      return reply.redirect(
        `${env.WEB_URL}/?auth_error=${encodeURIComponent(query.error ?? 'google_oauth_invalid_state')}`,
      );
    }

    if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
      return reply.redirect(`${env.WEB_URL}/?auth_error=google_not_configured`);
    }

    try {
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code: query.code,
          client_id: env.GOOGLE_CLIENT_ID,
          client_secret: env.GOOGLE_CLIENT_SECRET,
          redirect_uri: `${env.API_URL}/api/auth/google/callback`,
          grant_type: 'authorization_code',
        }),
      });

      const tokenData = (await tokenRes.json()) as {
        access_token?: string;
        error?: string;
        error_description?: string;
      };
      if (!tokenData.access_token) {
        app.log.error({ tokenData }, 'Google OAuth token exchange failed');
        return reply.redirect(
          `${env.WEB_URL}/?auth_error=${encodeURIComponent(tokenData.error ?? 'google_token_exchange_failed')}`,
        );
      }

      const profileRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      const profile = (await profileRes.json()) as {
        sub?: string;
        email?: string;
        name?: string;
        picture?: string;
      };

      if (!profile.sub || !profile.email) {
        return reply.redirect(`${env.WEB_URL}/?auth_error=google_missing_email`);
      }

      return handleOAuthIdentity(
        'google',
        profile.sub,
        profile.email,
        profile.name ?? profile.email,
        profile.picture,
        reply,
      );
    } catch (err) {
      app.log.error(err, 'Google OAuth callback unexpected error');
      return reply.redirect(`${env.WEB_URL}/?auth_error=google_callback_error`);
    }
  });

  // =========================================================================
  // GitHub OAuth2 Authorization Code Flow
  // =========================================================================
  app.get('/api/auth/github', async (_request, reply) => {
    if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) {
      return reply.status(501).send({
        error: 'GitHub OAuth2 is not configured yet. Add GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET to apps/api/.env.',
      });
    }
    const state = issueOAuthState(reply);

    const params = new URLSearchParams({
      client_id: env.GITHUB_CLIENT_ID,
      redirect_uri: `${env.API_URL}/api/auth/github/callback`,
      scope: 'read:user user:email',
      state,
    });
    return reply.redirect(`https://github.com/login/oauth/authorize?${params.toString()}`);
  });

  app.get('/api/auth/github/callback', async (request, reply) => {
    const query = request.query as { code?: string; state?: string; error?: string };

    if (query.error || !query.code || !verifyOAuthState(request, reply, query.state)) {
      app.log.warn({ query }, 'GitHub OAuth state/error validation failed');
      return reply.redirect(
        `${env.WEB_URL}/?auth_error=${encodeURIComponent(query.error ?? 'github_oauth_invalid_state')}`,
      );
    }

    if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) {
      return reply.redirect(`${env.WEB_URL}/?auth_error=github_not_configured`);
    }

    try {
      const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          client_id: env.GITHUB_CLIENT_ID,
          client_secret: env.GITHUB_CLIENT_SECRET,
          code: query.code,
          redirect_uri: `${env.API_URL}/api/auth/github/callback`,
        }),
      });

      const tokenData = (await tokenRes.json()) as {
        access_token?: string;
        error?: string;
        error_description?: string;
      };
      if (!tokenData.access_token) {
        app.log.error({ tokenData }, 'GitHub OAuth token exchange failed');
        return reply.redirect(
          `${env.WEB_URL}/?auth_error=${encodeURIComponent(tokenData.error ?? 'github_token_exchange_failed')}`,
        );
      }

      const ghHeaders = {
        Authorization: `Bearer ${tokenData.access_token}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'TupleLoom-App',
      };

      const userRes = await fetch('https://api.github.com/user', { headers: ghHeaders });
      const ghUser = (await userRes.json()) as {
        id?: number;
        login?: string;
        name?: string;
        email?: string | null;
        avatar_url?: string;
      };

      let email = ghUser.email ?? undefined;
      if (!email) {
        const emailsRes = await fetch('https://api.github.com/user/emails', { headers: ghHeaders });
        const emails = (await emailsRes.json()) as {
          email: string;
          primary: boolean;
          verified: boolean;
        }[];
        email =
          emails.find((e) => e.primary && e.verified)?.email ??
          emails.find((e) => e.verified)?.email ??
          emails[0]?.email;
      }

      if (!ghUser.id || !email) {
        return reply.redirect(`${env.WEB_URL}/?auth_error=github_missing_email`);
      }

      return handleOAuthIdentity(
        'github',
        String(ghUser.id),
        email,
        ghUser.name ?? ghUser.login ?? email,
        ghUser.avatar_url,
        reply,
      );
    } catch (err) {
      app.log.error(err, 'GitHub OAuth callback unexpected error');
      return reply.redirect(`${env.WEB_URL}/?auth_error=github_callback_error`);
    }
  });
}
