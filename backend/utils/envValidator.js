const REQUIRED_VARS = ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET', 'MONGO_URI', 'NODE_ENV'];

const SPRINT_VARS = [
  { key: 'JWT_ACCESS_SECRET', sprint: 'S13', fallback: true },
  { key: 'JWT_REFRESH_SECRET', sprint: 'S13', fallback: true },
  { key: 'MASTER_ENCRYPTION_KEY', sprint: 'S15', fallback: true },
  { key: 'LOG_IP_SALT', sprint: 'S15', fallback: true },
];

export const validateEnv = () => {
  const missing = REQUIRED_VARS.filter((v) => !process.env[v]);
  if (missing.length > 0 && process.env.NODE_ENV !== 'test') {
    throw new Error(`Missing required env vars: ${missing.join(', ')}`);
  }

  if (process.env.NODE_ENV !== 'test') {
    SPRINT_VARS.forEach(({ key, sprint }) => {
      if (!process.env[key]) {
        console.warn(`[envValidator] ⚠️  ${key} non settato (${sprint}) — usando fallback`);
      }
    });
  }
  return true;
};

export default validateEnv;
