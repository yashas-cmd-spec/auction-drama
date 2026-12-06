import { Router } from 'express';
import { OAuth2Client } from 'google-auth-library';
import { z } from 'zod';
import { env, isGoogleOAuthConfigured } from '../config/env.js';
import { prisma } from '../db/prisma.js';
import {
  AuthedRequest,
  authRateLimiter,
  requireAuth,
  signSessionToken,
} from '../middleware/auth.js';

export const authRouter = Router();

const googleClient = isGoogleOAuthConfigured
  ? new OAuth2Client(env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET, env.GOOGLE_CALLBACK_URL)
  : null;

function setSessionCookie(res: import('express').Response, token: string) {
  res.cookie('ad_session', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

function buildGuestAvatar(name: string): string {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'AD';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#D4AF37"/><stop offset="100%" stop-color="#8A6614"/></linearGradient></defs><rect width="96" height="96" rx="48" fill="#141824"/><circle cx="48" cy="48" r="44" fill="none" stroke="url(#g)" stroke-width="4"/><text x="48" y="56" font-family="Arial,sans-serif" font-weight="700" font-size="30" fill="#F6E299" text-anchor="middle">${initials}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

async function formatUserResponse(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { profile: true },
  });
  if (!user) return null;
  return {
    id: user.id,
    email: user.email,
    authProvider: user.authProvider,
    role: user.role,
    isGuest: user.isGuest,
    displayName: user.profile?.displayName || 'Auction Player',
    avatarUrl: user.profile?.avatarUrl || buildGuestAvatar('Auction Player'),
    onlineStatus: user.profile?.onlineStatus || 'ONLINE',
    introSeen: user.profile?.introSeen ?? false,
  };
}

// Public config status (never exposes secrets)
authRouter.get('/providers', (_req, res) => {
  res.json({
    googleEnabled: isGoogleOAuthConfigured,
    firebaseEnabled: Boolean(env.FIREBASE_PROJECT_ID),
    guestEnabled: true,
  });
});

// Guest Login
const guestSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, 'Display name must be at least 2 characters')
    .max(28, 'Display name must be at most 28 characters'),
});

authRouter.post('/guest', authRateLimiter, async (req, res) => {
  const parsed = guestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message || 'Invalid display name' });
    return;
  }

  const displayName = parsed.data.displayName;
  const user = await prisma.user.create({
    data: {
      authProvider: 'GUEST',
      isGuest: true,
      role: 'USER',
      profile: {
        create: {
          displayName,
          avatarUrl: buildGuestAvatar(displayName),
          onlineStatus: 'ONLINE',
          introSeen: true,
        },
      },
    },
  });

  const token = signSessionToken({ userId: user.id, isGuest: true, role: user.role });
  setSessionCookie(res, token);
  const formatted = await formatUserResponse(user.id);
  res.status(201).json({ user: formatted, token });
});

// Google OAuth 2.0 Redirect Start
authRouter.get('/google', (_req, res) => {
  if (!googleClient) {
    res.status(503).json({
      error:
        'Google OAuth is not configured on this server. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env.',
      code: 'GOOGLE_OAUTH_NOT_CONFIGURED',
    });
    return;
  }
  const url = googleClient.generateAuthUrl({
    access_type: 'online',
    scope: ['openid', 'email', 'profile'],
    prompt: 'select_account',
  });
  res.redirect(url);
});

// Google OAuth 2.0 Callback
authRouter.get('/google/callback', async (req, res) => {
  if (!googleClient) {
    res.redirect(`${env.CLIENT_URL}/login?error=google_not_configured`);
    return;
  }
  const code = typeof req.query.code === 'string' ? req.query.code : '';
  if (!code) {
    res.redirect(`${env.CLIENT_URL}/login?error=google_missing_code`);
    return;
  }

  try {
    const { tokens } = await googleClient.getToken(code);
    if (!tokens.id_token) {
      res.redirect(`${env.CLIENT_URL}/login?error=google_missing_token`);
      return;
    }
    const ticket = await googleClient.verifyIdToken({
      idToken: tokens.id_token,
      audience: env.GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    if (!payload || !payload.sub || !payload.email) {
      res.redirect(`${env.CLIENT_URL}/login?error=google_invalid_profile`);
      return;
    }

    const email = payload.email.toLowerCase();
    const role = env.ADMIN_EMAILS.includes(email) ? 'ADMIN' : 'USER';
    const displayName = payload.name || email.split('@')[0];
    const avatarUrl = payload.picture || buildGuestAvatar(displayName);

    let user = await prisma.user.findFirst({
      where: { OR: [{ googleId: payload.sub }, { email }] },
    });

    if (!user) {
      user = await prisma.user.create({
        data: {
          email,
          googleId: payload.sub,
          authProvider: 'GOOGLE',
          isGuest: false,
          role,
          profile: {
            create: {
              displayName,
              avatarUrl,
              onlineStatus: 'ONLINE',
              introSeen: true,
            },
          },
        },
      });
    } else {
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          googleId: payload.sub,
          email,
          authProvider: 'GOOGLE',
          isGuest: false,
          role,
          profile: {
            upsert: {
              create: { displayName, avatarUrl, onlineStatus: 'ONLINE', introSeen: true },
              update: { avatarUrl, onlineStatus: 'ONLINE', lastSeenAt: new Date() },
            },
          },
        },
      });
    }

    const token = signSessionToken({ userId: user.id, isGuest: false, role: user.role });
    setSessionCookie(res, token);
    res.redirect(`${env.CLIENT_URL}/auth-callback?token=${encodeURIComponent(token)}`);
  } catch (err) {
    console.error('Google OAuth callback error:', err);
    res.redirect(`${env.CLIENT_URL}/login?error=google_auth_failed`);
  }
});

// Current authenticated user
authRouter.get('/me', requireAuth, async (req: AuthedRequest, res) => {
  const user = await formatUserResponse(req.auth!.userId);
  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }
  await prisma.userProfile.updateMany({
    where: { userId: user.id },
    data: { lastSeenAt: new Date(), onlineStatus: 'ONLINE' },
  });
  res.json({ user });
});

// Update profile (displayName, introSeen)
const updateProfileSchema = z.object({
  displayName: z.string().trim().min(2).max(28).optional(),
  introSeen: z.boolean().optional(),
});

authRouter.patch('/profile', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = updateProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message || 'Invalid profile update' });
    return;
  }
  await prisma.userProfile.update({
    where: { userId: req.auth!.userId },
    data: {
      ...(parsed.data.displayName ? { displayName: parsed.data.displayName } : {}),
      ...(parsed.data.introSeen !== undefined ? { introSeen: parsed.data.introSeen } : {}),
      lastSeenAt: new Date(),
    },
  });
  const user = await formatUserResponse(req.auth!.userId);
  res.json({ user });
});

// Logout
authRouter.post('/logout', async (req, res) => {
  res.clearCookie('ad_session', { path: '/' });
  res.json({ ok: true });
});
