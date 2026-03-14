export default async function sprintSetup() {
  if (!process.env.JWT_ACCESS_SECRET)
    process.env.JWT_ACCESS_SECRET = 'test-access-secret-32chars!!';
  if (!process.env.JWT_REFRESH_SECRET)
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-32chars!!';
  if (!process.env.ACCESS_TOKEN_EXPIRY) process.env.ACCESS_TOKEN_EXPIRY = '900';
  if (!process.env.REFRESH_TOKEN_EXPIRY) process.env.REFRESH_TOKEN_EXPIRY = '604800';
  if (!process.env.MASTER_ENCRYPTION_KEY) process.env.MASTER_ENCRYPTION_KEY = 'a'.repeat(64);
  if (!process.env.LOG_IP_SALT) process.env.LOG_IP_SALT = 'test-salt-for-ip-hashing';
  if (!process.env.ENCRYPTION_KEY_VERSION) process.env.ENCRYPTION_KEY_VERSION = '1';
}
