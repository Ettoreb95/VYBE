import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import User from '../models/user.model.js';
import Post from '../models/post.model.js';

const updateShadowScoreMock = jest.fn();
const invalidateUserFeedMock = jest.fn();
const invalidateFeedMock = jest.fn();
const heuristicAIScoreMock = jest.fn();
const detectAIContentMock = jest.fn();

jest.unstable_mockModule('../services/shadowScore.service.js', () => ({
  updateShadowScore: updateShadowScoreMock,
}));

jest.unstable_mockModule('../services/feedCache.service.js', () => ({
  getCachedFeed: jest.fn().mockResolvedValue(null),
  setCachedFeed: jest.fn().mockResolvedValue(undefined),
  getCachedAntiCartelFeed: jest.fn().mockResolvedValue(null),
  setCachedAntiCartelFeed: jest.fn().mockResolvedValue(undefined),
  invalidateUserFeed: invalidateUserFeedMock,
  invalidateFeed: invalidateFeedMock,
}));

jest.unstable_mockModule('../services/contentModerator.js', () => ({
  getContextFromPost: jest.fn().mockReturnValue('test'),
  moderateContent: jest.fn().mockResolvedValue({ action: 'allow' }),
}));

jest.unstable_mockModule('../services/translator.js', () => ({
  detectLanguage: jest.fn().mockResolvedValue('it'),
}));

jest.unstable_mockModule('../utils/searchSync.js', () => ({
  syncPostCreateOrUpdate: jest.fn().mockResolvedValue(undefined),
}));

jest.unstable_mockModule('../utils/analytics.js', () => ({
  track: jest.fn().mockResolvedValue(undefined),
}));

jest.unstable_mockModule('../utils/cache.js', () => ({
  invalidatePattern: jest.fn().mockResolvedValue(undefined),
}));

jest.unstable_mockModule('../services/aiDetector.js', () => ({
  detectAIContent: detectAIContentMock,
  heuristicAIScore: heuristicAIScoreMock,
}));

const controllers = await import('../controllers/post/post.crud.controllers.js');

describe('AI propagation (post create → async flagging + feed ranking)', () => {
  beforeEach(async () => {
    updateShadowScoreMock.mockReset();
    invalidateUserFeedMock.mockReset();
    invalidateFeedMock.mockReset();
    heuristicAIScoreMock.mockReset();
    detectAIContentMock.mockReset();

    await Promise.all([User.deleteMany({}), Post.deleteMany({})]);
  });

  it('createPost: non-blocking AI flagging aggiorna Post + shadowScore + invalidazione cache', async () => {
    const author = await User.create({
      username: 'author_ai',
      email: 'author_ai@example.com',
      password: 'Password123!',
    });

    detectAIContentMock.mockResolvedValue({ score: 0, label: 'Umano' });
    heuristicAIScoreMock.mockReturnValue({ score: 80, label: 'Generato con IA' });
    updateShadowScoreMock.mockResolvedValue(50);
    invalidateUserFeedMock.mockResolvedValue(undefined);
    invalidateFeedMock.mockResolvedValue(undefined);

    const req = {
      body: {
        content:
          'As an AI language model, it is worth noting that furthermore, leverage and synergy are critical.',
        topic: 'insight',
      },
      userId: author._id.toString(),
      files: {},
      file: null,
    };

    const res = {
      statusCode: null,
      payload: null,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(payload) {
        this.payload = payload;
        return payload;
      },
    };

    const next = jest.fn();

    await controllers.createPost(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(201);
    expect(res.payload?.post?._id).toBeTruthy();
    expect(res.payload?.post?.aiFlag).toBe(false);

    await new Promise((r) => setImmediate(r));
    await new Promise((r) => setImmediate(r));

    const updated = await Post.findById(res.payload.post._id).lean();
    expect(updated.aiFlag).toBe(true);
    expect(updated.aiScore).toBe(80);

    expect(updateShadowScoreMock).toHaveBeenCalledWith(author._id.toString(), 'aiGeneratedContent');
    expect(invalidateUserFeedMock).toHaveBeenCalledWith(author._id.toString());
    expect(invalidateFeedMock).toHaveBeenCalledWith(author._id.toString());
  });

  it('getPostAIAnalysis: restituisce aiFlag/aiScore/label', async () => {
    const author = await User.create({
      username: 'author_ai2',
      email: 'author_ai2@example.com',
      password: 'Password123!',
    });
    const post = await Post.create({
      author: author._id,
      content: 'Furthermore, it is worth noting that leverage and synergy delve into this context.',
      topic: 'insight',
      status: 'published',
      aiFlag: true,
      aiScore: 90,
    });

    heuristicAIScoreMock.mockReturnValue({ score: 90, label: 'Generato con IA' });

    const req = { params: { id: post._id.toString() } };
    const res = {
      statusCode: null,
      payload: null,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(payload) {
        this.payload = payload;
        return payload;
      },
    };
    const next = jest.fn();

    await controllers.getPostAIAnalysis(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(200);
    expect(res.payload).toEqual({ aiFlag: true, aiScore: 90, label: 'Generato con IA' });
  });
});
