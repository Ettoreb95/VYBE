import https from 'https';
import http from 'http';
import { URL } from 'url';

const MAX_REDIRECTS = 5;
const MAX_SIZE = 2 * 1024 * 1024; // 2MB: YouTube puts OG tags after ~770KB of inline scripts
const TIMEOUT_MS = 6000; // hard overall timeout per hop
const BROWSER_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

/**
 * Parse Open Graph / basic metadata from an HTML string.
 */
const extractMetadata = (html, originalUrl) => {
  const metadata = { url: originalUrl, title: '', description: '', image: '' };

  // Flexible meta matcher: supports <meta property="og:title" content="...">
  // as well as reversed attribute order (content before property/name).
  const meta = new Map();
  const metaRegex =
    /<meta\b[^>]*?(?:(?:property|name)=["']([^"']+)["'][^>]*?content=["']([^"']*)["']|content=["']([^"']*)["'][^>]*?(?:property|name)=["']([^"']+)["'])[^>]*>/gi;

  let m;
  while ((m = metaRegex.exec(html)) !== null) {
    const key = (m[1] || m[4] || '').toLowerCase();
    const value = m[2] !== undefined ? m[2] : m[3];
    if (key && !meta.has(key)) meta.set(key, value);
  }

  metadata.title =
    meta.get('og:title') ||
    meta.get('twitter:title') ||
    (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1]?.trim() ||
    '';

  metadata.description =
    meta.get('og:description') || meta.get('twitter:description') || meta.get('description') || '';

  metadata.image = meta.get('og:image') || meta.get('twitter:image') || '';

  // Resolve relative image URLs against the original URL
  if (metadata.image && metadata.image.startsWith('/')) {
    try {
      metadata.image = new URL(metadata.image, originalUrl).href;
    } catch (_e) {
      /* keep as-is */
    }
  }

  return metadata;
};

/**
 * Fetches Open Graph metadata from a URL.
 * Follows redirects, enforces a hard timeout, and caps response size.
 * @param {string} targetUrl
 * @returns {Promise<{title: string, description: string, image: string, url: string}>}
 */
export const fetchUrlMetadata = (targetUrl) => {
  return new Promise((resolve, reject) => {
    let settled = false;
    let currentUrl = targetUrl;
    let redirectCount = 0;

    const finish = (value, isError = false) => {
      if (settled) return;
      settled = true;
      if (isError) reject(value);
      else resolve(value);
    };

    const fetchOne = (urlStr) => {
      let parsedUrl;
      try {
        parsedUrl = new URL(urlStr);
      } catch (_e) {
        return finish(new Error('Invalid URL'), true);
      }

      if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
        return finish(new Error('Unsupported protocol'), true);
      }

      const protocol = parsedUrl.protocol === 'https:' ? https : http;

      const req = protocol.get(
        urlStr,
        {
          headers: {
            'User-Agent': BROWSER_UA,
            Accept: 'text/html,application/xhtml+xml',
            'Accept-Language': 'it-IT,it;q=0.9,en;q=0.8',
          },
        },
        (res) => {
          // Redirect handling
          if (
            res.statusCode >= 300 &&
            res.statusCode < 400 &&
            res.headers.location &&
            redirectCount < MAX_REDIRECTS
          ) {
            res.resume();
            redirectCount += 1;
            try {
              const nextUrl = new URL(res.headers.location, urlStr).href;
              currentUrl = nextUrl;
              fetchOne(nextUrl);
            } catch (_e) {
              finish(new Error('Invalid redirect location'), true);
            }
            return;
          }

          if (res.statusCode >= 400) {
            res.resume();
            return finish(new Error(`HTTP ${res.statusCode}`), true);
          }

          const chunks = [];
          let size = 0;
          let truncated = false;

          res.on('data', (chunk) => {
            if (truncated) return;
            size += chunk.length;
            if (size > MAX_SIZE) {
              truncated = true;
              chunks.push(chunk);
              // Destroy response to stop streaming; resolve with what we have
              res.destroy();
              const html = Buffer.concat(chunks).toString('utf8');
              finish(extractMetadata(html, currentUrl || targetUrl));
              return;
            }
            chunks.push(chunk);
          });

          res.on('end', () => {
            if (truncated) return; // already resolved
            const html = Buffer.concat(chunks).toString('utf8');
            finish(extractMetadata(html, currentUrl || targetUrl));
          });

          res.on('error', (err) => {
            if (truncated) return;
            finish(err, true);
          });
        },
      );

      // Hard timeout: destroy and reject
      const timer = setTimeout(() => {
        req.destroy(new Error('Request timeout'));
      }, TIMEOUT_MS);

      req.on('error', (err) => {
        clearTimeout(timer);
        finish(err, true);
      });

      req.on('close', () => {
        clearTimeout(timer);
      });
    };

    fetchOne(targetUrl);
  });
};
