import { describe, it, expect } from '@jest/globals';
import User from '../models/user.model.js';
import { createUserAndLogin } from './helpers.js';
import { requireTopicMembership } from '../middlewares/topicAccess.middleware.js';

describe('Middleware topicAccess - regole di accesso', () => {
  const createRes = () => {
    const res = {
      statusCode: null,
      body: null,
      status(code) {
        res.statusCode = code;
        return res;
      },
      json(payload) {
        res.body = payload;
        return res;
      },
    };
    return res;
  };

  it('P0-1: VYBE (like) sempre consentito senza membership', async () => {
    const middleware = requireTopicMembership('like');
    const req = {
      userId: 'test-user-id',
      query: { topic: 'medicina' },
      body: {},
      params: {},
    };
    const res = createRes();
    let nextCalled = false;
    const next = () => {
      nextCalled = true;
    };

    await middleware(req, res, next);

    expect(nextCalled).toBe(true);
    expect(res.statusCode).toBe(null);
    expect(res.body).toBe(null);
  });

  it('P0-2: CONTRIBUISCI bloccato senza membership (comment)', async () => {
    const { userId } = await createUserAndLogin({
      username: 'no_member_user',
      email: 'no_member@example.com',
    });
    const middleware = requireTopicMembership('comment');
    const req = {
      userId,
      disableTopicAccessBypass: true,
      body: { topic: 'medicina' },
      query: {},
      params: {},
    };
    const res = createRes();
    let nextCalled = false;
    const next = () => {
      nextCalled = true;
    };

    await middleware(req, res, next);

    expect(nextCalled).toBe(false);
    expect(res.statusCode).toBe(403);
    expect(res.body?.code).toBe('NOT_MEMBER');
  });

  it('P0-3: PUBBLICA bloccato a level 0', async () => {
    const { userId } = await createUserAndLogin({
      username: 'lvl0_user',
      email: 'lvl0@example.com',
    });
    await User.findByIdAndUpdate(userId, {
      $push: { topicMemberships: { topic: 'medicina', level: 0 } },
    });
    const middleware = requireTopicMembership('publish');
    const req = {
      userId,
      disableTopicAccessBypass: true,
      body: { topic: 'medicina' },
      query: {},
      params: {},
    };
    const res = createRes();
    let nextCalled = false;
    const next = () => {
      nextCalled = true;
    };

    await middleware(req, res, next);

    expect(nextCalled).toBe(false);
    expect(res.statusCode).toBe(403);
    expect(res.body?.code).toBe('LEVEL_TOO_LOW');
  });

  it('P0-4: PUBBLICA consentito a level 1', async () => {
    const { userId } = await createUserAndLogin({
      username: 'lvl1_user',
      email: 'lvl1@example.com',
    });
    await User.findByIdAndUpdate(userId, {
      $push: { topicMemberships: { topic: 'medicina', level: 1 } },
    });
    const middleware = requireTopicMembership('publish');
    const req = {
      userId,
      disableTopicAccessBypass: true,
      body: { topic: 'medicina' },
      query: {},
      params: {},
    };
    const res = createRes();
    let nextCalled = false;
    const next = () => {
      nextCalled = true;
    };

    await middleware(req, res, next);

    expect(nextCalled).toBe(true);
    expect(res.statusCode).toBe(null);
    expect(req.topicMembership?.level).toBe(1);
  });
});
