import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import { Strategy as GitHubStrategy } from 'passport-github2';

function baseUrlFromEnv() {
  const raw = String(process.env.BACKEND_URL || '').trim();
  if (raw) return raw.replace(/\/+$/, '');
  const port = process.env.PORT ? String(process.env.PORT) : '5001';
  return `http://localhost:${port}`;
}

export function configurePassport() {
  const googleClientId = String(process.env.GOOGLE_CLIENT_ID || '').trim();
  const googleClientSecret = String(process.env.GOOGLE_CLIENT_SECRET || '').trim();
  const githubClientId = String(process.env.GITHUB_CLIENT_ID || '').trim();
  const githubClientSecret = String(process.env.GITHUB_CLIENT_SECRET || '').trim();

  const baseUrl = baseUrlFromEnv();

  if (googleClientId && googleClientSecret) {
    passport.use(
      new GoogleStrategy(
        {
          clientID: googleClientId,
          clientSecret: googleClientSecret,
          callbackURL: `${baseUrl}/api/v1/auth/google/callback`,
          passReqToCallback: false,
        },
        async (_accessToken, _refreshToken, profile, done) => {
          try {
            const email = profile?.emails?.[0]?.value || null;
            const name = profile?.displayName || null;
            const avatar = profile?.photos?.[0]?.value || null;
            done(null, { provider: 'google', providerId: profile?.id, email, name, avatar });
          } catch (err) {
            done(err);
          }
        },
      ),
    );
  }

  if (githubClientId && githubClientSecret) {
    passport.use(
      new GitHubStrategy(
        {
          clientID: githubClientId,
          clientSecret: githubClientSecret,
          callbackURL: `${baseUrl}/api/v1/auth/github/callback`,
          scope: ['user:email'],
        },
        async (_accessToken, _refreshToken, profile, done) => {
          try {
            const email = profile?.emails?.find((e) => e?.value)?.value || null;
            const name = profile?.displayName || profile?.username || null;
            const avatar = profile?.photos?.[0]?.value || null;
            done(null, { provider: 'github', providerId: profile?.id, email, name, avatar });
          } catch (err) {
            done(err);
          }
        },
      ),
    );
  }

  return passport;
}

export default passport;
