export function noCacheMiddleware(req, res, next) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('Pragma', 'no-cache');
  next();
}

export function shortCacheMiddleware(req, res, next) {
  res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=60');
  next();
}
