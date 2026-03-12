/**
 * @jest-environment node
 */
import { describe, it, expect, jest } from '@jest/globals';

jest.mock('web-push', () => ({
  __esModule: true,
  default: {
    setVapidDetails: jest.fn(),
    sendNotification: jest.fn(),
  },
}));

import webpush from 'web-push';
import { sendPushNotification } from '../utils/webPush.js';

describe('webPush utils', () => {
  const sub = { endpoint: 'https://example.com/push' };
  const payload = { title: 'Hello' };

  it('returns expired:false on success', async () => {
    webpush.sendNotification.mockResolvedValueOnce();
    const res = await sendPushNotification(sub, payload);
    expect(res).toEqual({ expired: false });
  });

  it('returns expired:true on 410/404', async () => {
    webpush.sendNotification.mockRejectedValueOnce({ statusCode: 410 });
    const res = await sendPushNotification(sub, payload);
    expect(res).toEqual({ expired: true });
  });

  it('returns error object on generic failure', async () => {
    const err = new Error('boom');
    err.statusCode = 500;
    webpush.sendNotification.mockRejectedValueOnce(err);
    const res = await sendPushNotification(sub, payload);
    expect(res.expired).toBe(false);
    expect(res.error).toBe(err);
  });
});
