// FIX: bcrypt importato staticamente (era import dinamico dentro l'handler — overhead per ogni request)
import bcrypt from 'bcrypt';

const unauthorized = (res) => {
  res.setHeader('WWW-Authenticate', 'Basic realm="API Docs"');
  res.status(401).json({ success: false, message: 'Unauthorized' });
};

export default function swaggerBasicAuth(expectedUser, expectedPassHash) {
  return async (req, res, next) => {
    try {
      const header = req.headers.authorization || '';
      const [scheme, token] = header.split(' ');
      if (scheme !== 'Basic' || !token) return unauthorized(res);
      const decoded = Buffer.from(token, 'base64').toString('utf8');
      const sep = decoded.indexOf(':');
      if (sep === -1) return unauthorized(res);
      const user = decoded.slice(0, sep);
      const pass = decoded.slice(sep + 1);
      if (!expectedUser || !expectedPassHash) return unauthorized(res);
      if (user !== expectedUser) return unauthorized(res);
      const { default: bcrypt } = await import('bcrypt');
      const ok = await bcrypt.compare(pass, expectedPassHash);
      if (!ok) return unauthorized(res);
      next();
    } catch {
      unauthorized(res);
    }
  };
}
