import { describe, it, expect } from '@jest/globals';
import request from 'supertest';
import { app } from '../socket.js';
import User from '../models/user.model.js';
import { getCsrfToken, createUserAndLogin } from './helpers.js';

describe('Post aiDeclaration - vincoli percentuale AI', () => {
  it('P0-5: aiDeclaration blocca percentuale > 5%', async () => {
    const { token, userId } = await createUserAndLogin({
      username: 'ai_user1',
      email: 'ai1@example.com',
    });
    await User.findByIdAndUpdate(userId, {
      $push: { topicMemberships: { topic: 'medicina', level: 1 } },
    });
    const csrf = await getCsrfToken(app);
    const payload = {
      content: 'Post con AI sopra limite',
      topic: 'medicina',
      aiDeclaration: { hasAiContent: true, aiPercentage: 6, aiUsageType: 'supporto_editoriale' },
    };
    const res = await request(app)
      .post('/api/v1/posts/create')
      .set('x-csrf-token', csrf)
      .set('Cookie', `${token}; csrf-token=${csrf}`)
      .send(payload);
    expect(res.status).toBe(400);
    expect(res.body?.code).toBe('AI_LIMIT_EXCEEDED');
  });

  it('P0-6: aiDeclaration accetta percentuale <= 5%', async () => {
    const { token, userId } = await createUserAndLogin({
      username: 'ai_user2',
      email: 'ai2@example.com',
    });
    await User.findByIdAndUpdate(userId, {
      $push: { topicMemberships: { topic: 'medicina', level: 1 } },
    });
    const csrf = await getCsrfToken(app);
    const payload = {
      content: 'Post con AI sotto limite',
      topic: 'medicina',
      aiDeclaration: { hasAiContent: true, aiPercentage: 4, aiUsageType: 'supporto_editoriale' },
    };
    const res = await request(app)
      .post('/api/v1/posts/create')
      .set('x-csrf-token', csrf)
      .set('Cookie', `${token}; csrf-token=${csrf}`)
      .send(payload);
    expect(res.status).toBe(201);
    expect(res.body?.post?.aiDeclaration?.hasAiContent).toBe(true);
    expect(res.body?.post?.aiDeclaration?.aiPercentage).toBe(4);
  });
});
