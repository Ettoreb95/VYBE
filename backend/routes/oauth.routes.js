import express from 'express';
import crypto from 'crypto';
import bcrypt from 'bcrypt';
import passport from '../config/passport.config.js';
import UserRepository from '../repositories/user.repository.js';
import RefreshToken from '../models/RefreshToken.js';
import { genToken } from '../config/token.js';
import { setAuthCookies } from '../utils/cookie.helper.js';
import { hashSha256Lowercase } from '../utils/crypto.js';

const router = express.Router();

function frontendBaseUrl() {
  const direct = String(process.env.FRONTEND_URL || '').trim();
  if (direct) return direct.replace(/\/+$/, '');
  const cors = String(process.env.CORS_ORIGIN || '').trim();
  if (cors) return cors.split(',')[0].trim().replace(/\/+$/, '');
  return 'http://localhost:5173';
}

function redirectWithError(res, code) {
  const base = frontendBaseUrl();
  const q = encodeURIComponent(String(code || 'oauth_error'));
  return res.redirect(302, `${base}/login?oauthError=${q}`);
}

async function issueTokens(userId, userAgent) {
  const accessToken = genToken(userId);
  const refreshToken = crypto.randomBytes(64).toString('hex');
  const familyId = crypto.randomUUID?.() || crypto.randomBytes(16).toString('hex');
  const hashed = crypto.createHash('sha256').update(refreshToken).digest('hex');
  await RefreshToken.create({
    token: hashed,
    family: familyId,
    userId,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    deviceInfo: userAgent || '',
    tokenRaw: process.env.NODE_ENV === 'test' ? refreshToken : null,
  });
  return { accessToken, refreshToken };
}

function normalizeUsernameBase(input) {
  return String(input || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 24);
}

async function ensureUniqueUsername(base) {
  const b = normalizeUsernameBase(base) || `user_${Math.floor(Math.random() * 10000)}`;
  const candidates = [b, `${b}${Math.floor(Math.random() * 1000)}`].map((c) => c.slice(0, 30));
  for (const c of candidates) {
    const exists = await UserRepository.findOne({ username: c });
    if (!exists) return c;
  }
  for (let i = 0; i < 20; i += 1) {
    const c = `${b}${Math.floor(Math.random() * 100000)}`.slice(0, 30);
    const exists = await UserRepository.findOne({ username: c });
    if (!exists) return c;
  }
  return `${b}${Date.now()}`.slice(0, 30);
}

async function upsertOauthUser({ provider, providerId, email, name, avatar }) {
  const pid = String(providerId || '').trim();
  if (!pid) return { user: null, error: 'provider_id_missing' };

  const providerField =
    provider === 'google' ? 'googleId' : provider === 'github' ? 'githubId' : null;
  if (!providerField) return { user: null, error: 'provider_not_supported' };

  const byProvider = await UserRepository.findOne({ [providerField]: pid });
  if (byProvider) {
    return { user: byProvider, error: null };
  }

  const em = email ? String(email).trim().toLowerCase() : '';
  if (!em) return { user: null, error: 'email_missing' };

  const emailHash = hashSha256Lowercase(em);
  const byEmail = await UserRepository.findOneWithSelect(
    { emailHash },
    `${providerField} username emailHash isBanned isVerified`,
  );
  if (byEmail) {
    if (byEmail.isBanned) return { user: null, error: 'account_banned' };
    await UserRepository.updateOne(
      { _id: byEmail._id },
      { $set: { [providerField]: pid, isVerified: true } },
    );
    const fresh = await UserRepository.findById(byEmail._id);
    return { user: fresh, error: null };
  }

  const username = await ensureUniqueUsername(name || em.split('@')[0]);
  const randomPass = crypto.randomBytes(32).toString('hex');
  const hashedPass = await bcrypt.hash(randomPass, 12);
  const created = await UserRepository.create({
    username,
    email: em,
    password: hashedPass,
    name: name || '',
    profileImage: avatar || '',
    isVerified: true,
    [providerField]: pid,
  });
  return { user: created, error: null };
}

router.get(
  '/google',
  passport.authenticate('google', {
    session: false,
    scope: ['profile', 'email'],
  }),
);

router.get('/google/callback', (req, res, next) => {
  passport.authenticate('google', { session: false }, async (err, oauthUser) => {
    try {
      if (err) return redirectWithError(res, 'oauth_failed');
      const { user, error } = await upsertOauthUser({
        provider: oauthUser?.provider,
        providerId: oauthUser?.providerId,
        email: oauthUser?.email,
        name: oauthUser?.name,
        avatar: oauthUser?.avatar,
      });
      if (error) return redirectWithError(res, error);
      if (!user) return redirectWithError(res, 'user_not_found');

      const { accessToken, refreshToken } = await issueTokens(
        user._id,
        req.get('user-agent') || '',
      );
      setAuthCookies(res, accessToken, refreshToken);
      const base = frontendBaseUrl();
      return res.redirect(302, `${base}/feed`);
    } catch (_e) {
      return redirectWithError(res, 'oauth_failed');
    }
  })(req, res, next);
});

router.get(
  '/github',
  passport.authenticate('github', {
    session: false,
  }),
);

router.get('/github/callback', (req, res, next) => {
  passport.authenticate('github', { session: false }, async (err, oauthUser) => {
    try {
      if (err) return redirectWithError(res, 'oauth_failed');
      const { user, error } = await upsertOauthUser({
        provider: oauthUser?.provider,
        providerId: oauthUser?.providerId,
        email: oauthUser?.email,
        name: oauthUser?.name,
        avatar: oauthUser?.avatar,
      });
      if (error) return redirectWithError(res, error);
      if (!user) return redirectWithError(res, 'user_not_found');

      const { accessToken, refreshToken } = await issueTokens(
        user._id,
        req.get('user-agent') || '',
      );
      setAuthCookies(res, accessToken, refreshToken);
      const base = frontendBaseUrl();
      return res.redirect(302, `${base}/feed`);
    } catch (_e) {
      return redirectWithError(res, 'oauth_failed');
    }
  })(req, res, next);
});

export default router;
