import { describe, it, expect, vi } from 'vitest';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const offlineHtmlPath = path.resolve(__dirname, '../../public/offline.html');

async function createOfflineDom({ cachedPayload = null } = {}) {
  const html = await readFile(offlineHtmlPath, 'utf8');
  const fetchMock = vi.fn(() =>
    Promise.resolve({
      ok: true,
      status: 200,
      json: async () => ({}),
    }),
  );

  const directMatch = cachedPayload
    ? {
        json: async () => cachedPayload,
      }
    : null;

  const dom = new JSDOM(html, {
    url: 'http://127.0.0.1:4173/offline.html',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    beforeParse(window) {
      window.fetch = fetchMock;
      window.caches = {
        match: vi.fn(async () => directMatch),
        keys: vi.fn(async () => []),
        open: vi.fn(async () => ({
          keys: async () => [],
          match: async () => null,
        })),
      };
    },
  });

  await new Promise((resolve) => dom.window.setTimeout(resolve, 0));
  await new Promise((resolve) => dom.window.setTimeout(resolve, 0));

  return { dom, fetchMock };
}

describe('offline.html', () => {
  it('handles Trusted Types assignment errors without surfacing a fatal runtime failure', async () => {
    const { dom, fetchMock } = await createOfflineDom();

    const event = new dom.window.ErrorEvent('error', {
      message:
        "Failed to set the 'innerHTML' property on 'Element': This document requires 'TrustedHTML' assignment.",
      cancelable: true,
    });

    const dispatchResult = dom.window.dispatchEvent(event);
    const statusText = dom.window.document.getElementById('status')?.textContent || '';
    const payloads = fetchMock.mock.calls.map(([, options]) => JSON.parse(options.body));

    expect(dispatchResult).toBe(false);
    expect(statusText).toContain('Trusted Types');
    expect(payloads.some((entry) => entry.msg === '[DEBUG] trustedTypes.blocked')).toBe(true);

    dom.window.close();
  });

  it('renders cached content as text nodes instead of injecting HTML markup', async () => {
    const { dom } = await createOfflineDom({
      cachedPayload: {
        posts: [
          {
            title: 'Hello <img src=x onerror=alert(1)>',
            content: '<script>alert(1)</script>',
            topic: 'news',
            author: { username: 'alice' },
            createdAt: '2026-06-15T08:00:00.000Z',
          },
        ],
        offlineCachedAt: '2026-06-15T08:00:00.000Z',
      },
    });

    const list = dom.window.document.getElementById('list');
    const title = list?.querySelector('.title');
    const content = list?.querySelector('.content');

    expect(title?.textContent).toContain('<img src=x onerror=alert(1)>');
    expect(content?.textContent).toContain('<script>alert(1)</script>');
    expect(list?.querySelector('img')).toBeNull();
    expect(list?.querySelector('script')).toBeNull();

    dom.window.close();
  });
});
