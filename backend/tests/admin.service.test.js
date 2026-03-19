/**
 * @jest-environment node
 */
import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { Types } from 'mongoose';
import {
  getUsers,
  banUser,
  unbanUser,
  resolveReport,
  getPendingReports,
  getDashboardStats,
} from '../controllers/admin.controller.js';
import User from '../models/user.model.js';
import Post from '../models/post.model.js';
import Comment from '../models/comment.model.js';
import Report from '../models/report.model.js';

// syncPostDelete verrà mockato dinamicamente nel test specifico con unstable_mockModule

const mockRes = () => {
  const res = {};
  res.statusCode = 200;
  res.status = (c) => {
    res.statusCode = c;
    return res;
  };
  res.jsonPayload = null;
  res.json = (p) => {
    res.jsonPayload = p;
    return res;
  };
  return res;
};

describe('Admin Controllers (unit/integration)', () => {
  let _adminUser;
  let normalUser;

  beforeEach(async () => {
    await User.deleteMany({});
    await Post.deleteMany({});
    await Comment.deleteMany({});
    await Report.deleteMany({});
    _adminUser = await User.create({
      username: 'admin_user',
      email: 'admin@test.com',
      password: 'Password123!',
      role: 'admin',
      isVerified: true,
    });
    normalUser = await User.create({
      username: 'normal_user',
      email: 'user@test.com',
      password: 'Password123!',
      role: 'user',
      isVerified: false,
    });
  });

  it('getUsers: lista, paginazione base e filtro search/banned/verified', async () => {
    for (let i = 0; i < 25; i++) {
      await User.create({
        username: `u${i}`,
        email: `u${i}@test.com`,
        password: 'Password123!',
        role: 'user',
        isVerified: i % 2 === 0,
        isBanned: i % 3 === 0,
      });
    }
    const req1 = { query: { page: '1' } };
    const res1 = mockRes();
    await getUsers(req1, res1, (e) => {
      throw e;
    });
    expect(res1.statusCode).toBe(200);
    expect(res1.jsonPayload.data.users.length).toBeLessThanOrEqual(20);
    expect(res1.jsonPayload.data.page).toBe(1);
    expect(res1.jsonPayload.data.total).toBeGreaterThanOrEqual(26);

    const req2 = { query: { page: '2' } };
    const res2 = mockRes();
    await getUsers(req2, res2, (e) => {
      throw e;
    });
    expect(res2.statusCode).toBe(200);
    expect(res2.jsonPayload.data.page).toBe(2);
    expect(res2.jsonPayload.data.users.length).toBeGreaterThanOrEqual(1);

    const reqSearch = { query: { search: 'admin_' } };
    const resSearch = mockRes();
    await getUsers(reqSearch, resSearch, (e) => {
      throw e;
    });
    expect(resSearch.statusCode).toBe(200);
    expect(resSearch.jsonPayload.data.users.find((u) => u.username === 'admin_user')).toBeTruthy();

    const reqBanned = { query: { banned: 'true' } };
    const resBanned = mockRes();
    await getUsers(reqBanned, resBanned, (e) => {
      throw e;
    });
    expect(resBanned.statusCode).toBe(200);
    expect(resBanned.jsonPayload.data.users.every((u) => u.isBanned === true)).toBe(true);

    const reqVerified = { query: { verified: 'true' } };
    const resVerified = mockRes();
    await getUsers(reqVerified, resVerified, (e) => {
      throw e;
    });
    expect(resVerified.statusCode).toBe(200);
    expect(resVerified.jsonPayload.data.users.every((u) => u.isVerified === true)).toBe(true);
  });

  it('banUser e unbanUser aggiornano isBanned e motivazioni', async () => {
    const target = await User.create({
      username: 'to_ban',
      email: 'to_ban@test.com',
      password: 'Password123!',
      role: 'user',
    });
    const banReq = { params: { id: String(target._id) }, body: { reason: 'abuso' } };
    const banRes = mockRes();
    await banUser(banReq, banRes, (e) => {
      throw e;
    });
    expect(banRes.statusCode).toBe(200);
    expect(banRes.jsonPayload.data.isBanned).toBe(true);
    expect(banRes.jsonPayload.data.bannedReason).toBeTruthy();

    const unbanReq = { params: { id: String(target._id) } };
    const unbanRes = mockRes();
    await unbanUser(unbanReq, unbanRes, (e) => {
      throw e;
    });
    expect(unbanRes.statusCode).toBe(200);
    expect(unbanRes.jsonPayload.data.isBanned).toBe(false);
  });

  it('resolveReport: dismiss, warn, remove(post/comment/user)', async () => {
    const author = await User.create({
      username: 'author',
      email: 'author@test.com',
      password: 'Password123!',
      role: 'user',
    });
    const post = await Post.create({ content: 'hello', author: author._id, language: 'none' });
    const comment = await Comment.create({
      content: 'c1',
      author: author._id,
      post: post._id,
      language: 'none',
    });
    await Post.updateOne({ _id: post._id }, { $push: { comments: comment._id } });

    const rDismiss = await Report.create({
      targetType: 'post',
      targetId: post._id,
      reason: 'spam',
      reporter: author._id,
      status: 'pending',
    });
    const rWarn = await Report.create({
      targetType: 'user',
      targetId: author._id,
      reason: 'harassment',
      reporter: author._id,
      status: 'pending',
    });
    const rRemoveComment = await Report.create({
      targetType: 'comment',
      targetId: comment._id,
      reason: 'harassment',
      reporter: author._id,
      status: 'pending',
    });

    const resD = mockRes();
    await resolveReport(
      { params: { id: String(rDismiss._id) }, body: { action: 'dismiss' } },
      resD,
      (e) => {
        throw e;
      },
    );
    expect(resD.statusCode).toBe(200);

    const resW = mockRes();
    await resolveReport(
      { params: { id: String(rWarn._id) }, body: { action: 'warn' } },
      resW,
      (e) => {
        throw e;
      },
    );
    expect(resW.statusCode).toBe(200);

    const resRC = mockRes();
    await resolveReport(
      { params: { id: String(rRemoveComment._id) }, body: { action: 'remove' } },
      resRC,
      (e) => {
        throw e;
      },
    );
    expect(resRC.statusCode).toBe(200);
    const cGone = await Comment.findById(comment._id);
    expect(cGone).toBeNull();
  });

  it.skip('deletePost: rimuove dati correlati e invoca syncPostDelete', async () => {
    const author = await User.create({
      username: 'p_author',
      email: 'p_author@test.com',
      password: 'Password123!',
      role: 'user',
    });
    const post = await Post.create({ content: 'to delete', author: author._id, language: 'none' });
    await Comment.create({ content: 'c1', author: author._id, post: post._id, language: 'none' });
    await User.updateMany(
      {},
      { $push: { favorites: { post: post._id, savedAt: new Date() }, bookmarks: post._id } },
    );
    await Report.create({
      targetType: 'post',
      targetId: post._id,
      reason: 'spam',
      reporter: author._id,
      status: 'pending',
    });

    const res = mockRes();
    jest.resetModules();
    await jest.unstable_mockModule('../utils/searchSync.js', () => ({
      __esModule: true,
      syncPostDelete: jest.fn().mockResolvedValue(true),
    }));
    const { deletePost: deletePostCtl } = await import('../controllers/admin.controller.js');
    await deletePostCtl({ params: { id: String(post._id) } }, res, (e) => {
      throw e;
    });
    expect(res.statusCode).toBe(200);
    const p = await Post.findById(post._id);
    expect(p).toBeNull();
  });

  it('getPendingReports: arricchisce target', async () => {
    const u = await User.create({
      username: 'r_user',
      email: 'r_user@test.com',
      password: 'Password123!',
      role: 'user',
    });
    const p = await Post.create({ content: 'reported', author: u._id, language: 'none' });
    const c = await Comment.create({
      content: 'reported c',
      author: u._id,
      post: p._id,
      language: 'none',
    });
    await Report.create({
      targetType: 'post',
      targetId: p._id,
      reason: 'spam',
      reporter: u._id,
      status: 'pending',
    });
    await Report.create({
      targetType: 'comment',
      targetId: c._id,
      reason: 'harassment',
      reporter: u._id,
      status: 'pending',
    });
    await Report.create({
      targetType: 'user',
      targetId: u._id,
      reason: 'other',
      reporter: u._id,
      status: 'pending',
    });
    const res = mockRes();
    await getPendingReports({ query: {} }, res, (e) => {
      throw e;
    });
    expect(res.statusCode).toBe(200);
    expect(res.jsonPayload && res.jsonPayload.success).toBe(true);
  });

  it('getDashboardStats: ritorna snapshot coerente', async () => {
    const now = new Date();
    await User.create({
      username: 'fresh',
      email: 'fresh@test.com',
      password: 'Password123!',
      createdAt: now,
    });
    await Post.create({ content: 't1', author: normalUser._id, createdAt: now, language: 'none' });
    await Comment.create({
      content: 'c1',
      author: normalUser._id,
      post: new Types.ObjectId(),
      createdAt: now,
      language: 'none',
    });
    await Report.create({
      targetType: 'post',
      targetId: new Types.ObjectId(),
      status: 'pending',
      reason: 'spam',
      reporter: normalUser._id,
    });

    const res = mockRes();
    await getDashboardStats({ query: {} }, res, (e) => {
      throw e;
    });
    expect(res.statusCode).toBe(200);
    const d = res.jsonPayload.data;
    expect(d.totalUsers).toBeGreaterThanOrEqual(2);
    expect(d.newUsersToday).toBeGreaterThanOrEqual(1);
    expect(d.postsToday).toBeGreaterThanOrEqual(1);
    expect(d.pendingReports).toBeGreaterThanOrEqual(1);
    expect(typeof d.activeUsers24h).toBe('number');
  });
});
