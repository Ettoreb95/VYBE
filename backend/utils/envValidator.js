import logger from './logger.js';

const REQUIRED_VARS = ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET', 'MONGO_URI', 'NODE_ENV'];

const SPRINT_VARS = [
  { key: 'JWT_ACCESS_SECRET', sprint: 'S13', fallback: true },
  { key: 'JWT_REFRESH_SECRET', sprint: 'S13', fallback: true },
  { key: 'MASTER_ENCRYPTION_KEY', sprint: 'S15', fallback: true },
  { key: 'LOG_IP_SALT', sprint: 'S15', fallback: true },
];

/** Minimum length requirements for security-sensitive env vars */
const MIN_LENGTHS = {
  JWT_ACCESS_SECRET: 32,
  JWT_REFRESH_SECRET: 32,
  MASTER_ENCRYPTION_KEY: 16,
};

export const validateEnv = () => {
  const missing = REQUIRED_VARS.filter((v) => !process.env[v]);
  if (missing.length > 0 && process.env.NODE_ENV !== 'test') {
    throw new Error(`Missing required env vars: ${missing.join(', ')}`);
  }

  if (process.env.NODE_ENV !== 'test') {
    // Check minimum lengths for security-sensitive vars
    for (const [key, minLen] of Object.entries(MIN_LENGTHS)) {
      const val = process.env[key];
      if (val && val.length < minLen) {
        throw new Error(
          `Env var ${key} is too short (${val.length} chars). Minimum required: ${minLen} chars.`,
        );
      }
    }

    SPRINT_VARS.forEach(({ key, sprint }) => {
      if (!process.env[key]) {
        logger.warn(`[envValidator] ${key} non settato (${sprint}) - usando fallback`);
      }
    });
  }

  return true;
};

export default validateEnv;
