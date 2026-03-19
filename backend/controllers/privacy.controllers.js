import mongoose from 'mongoose';
import User from '../models/user.model.js';
import Post from '../models/post.model.js';
import Comment from '../models/comment.model.js';
import Conversation from '../models/conversation.model.js';
import Message from '../models/message.model.js';
import RefreshToken from '../models/RefreshToken.js';
import AuditLog, { saveAuditLog, hashWithSalt } from '../models/auditLog.model.js';
import AppError from '../utils/AppError.js';
import { ErrorCodes } from '../utils/errorCodes.js';
import { clearAuthCookies } from '../utils/cookie.helper.js';
import Follow from '../models/follow.model.js';

async function getOrCreateDeletedUser(session) {
  let u = await User.findOne({ username: '[utente eliminato]' }).session(session);
  if (u) return u;
  const email = 'deleted@system.local';
  u = await User.findOne({ email }).session(session);
  if (u) return u;
  const dummy = new User({
    username: '[utente eliminato]',
    email,
    password: 'x', // non usato; account non utilizzabile
    isBanned: true,
    bio: '',
  });
  await dummy.save({ session, validateBeforeSave: false });
  return dummy;
}

export const deleteAccountGDPR = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    const userId = req.userId;
    await session.withTransaction(async () => {
      const me = await User.findById(userId).session(session);
      if (!me) {
        throw new AppError('User not found', 404, ErrorCodes.NOT_FOUND);
      }
      const deletedUser = await getOrCreateDeletedUser(session);

      await Post.updateMany({ author: me._id }, { $set: { author: deletedUser._id } }).session(
        session,
      );

      await Comment.deleteMany({ author: me._id }).session(session);

      await User.updateMany(
        {},
        {
          $pull: {
            followers: me._id,
            following: me._id,
            blockedUsers: me._id,
            mutedUsers: me._id,
          },
        },
      ).session(session);

      await Message.updateMany({ sender: me._id }, { $set: { sender: deletedUser._id } }).session(
        session,
      );
      await Conversation.updateMany({ participants: me._id }, { $pull: { participants: me._id } })[
        'session'
      ](session);

      await RefreshToken.updateMany({ userId: me._id }, { $set: { revoked: true } }).session(
        session,
      );

      await User.findByIdAndDelete(me._id).session(session);
    });

    clearAuthCookies(res);
    await saveAuditLog({ action: 'DELETE_ACCOUNT', req, userId, success: true });

    return res.status(200).json({
      success: true,
      message: 'Account eliminato e contenuti anonimizzati',
    });
  } catch (error) {
    await saveAuditLog({ action: 'DELETE_ACCOUNT', req, userId: req.userId, success: false });
    next(error);
  } finally {
    session.endSession();
  }
};

export const exportMyData = async (req, res, next) => {
  try {
    const userId = req.userId;
    const me = await User.findById(userId);
    if (!me) {
      return next(new AppError('User not found', 404, ErrorCodes.NOT_FOUND));
    }

    // Rate limit: 1 export / 24h per utente
    const hashedUserId = hashWithSalt(userId.toString());
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const recent = await AuditLog.findOne({
      userId: hashedUserId,
      action: 'EXPORT_DATA',
      timestamp: { $gte: since },
    }).sort({ timestamp: -1 });
    if (recent) {
      return res.status(429).json({
        success: false,
        code: ErrorCodes.RATE_LIMIT_EXCEEDED,
        message: 'Hai già richiesto un export nelle ultime 24 ore',
      });
    }

    const posts = await Post.find({ author: userId, status: { $ne: 'hidden' } })
      .select('content topic title createdAt updatedAt comments')
      .lean();
    const comments = await Comment.find({ author: userId })
      .select('content post createdAt isEdited editedAt')
      .lean();
    const followerFollows = await Follow.find({ following: userId })
      .populate('follower', 'username')
      .lean();
    const followingFollows = await Follow.find({ follower: userId })
      .populate('following', 'username')
      .lean();
    const followers = followerFollows.map((f) => f.follower).filter(Boolean);
    const following = followingFollows.map((f) => f.following).filter(Boolean);

    const payload = {
      profile: {
        username: me.username,
        email: me.email,
        bio: me.bio,
        createdAt: me.createdAt,
      },
      posts,
      comments,
      followers: followers.map((u) => u.username),
      following: following.map((u) => u.username),
      exportedAt: new Date().toISOString(),
    };

    const safeUsername = String(me.username || '').replace(/[^a-z0-9_-]/gi, '_');
    const fileName = `vybe-export-${safeUsername}-${Date.now()}.json`;
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');

    await saveAuditLog({ action: 'EXPORT_DATA', req, userId, success: true });

    return res.status(200).send(JSON.stringify(payload, null, 2));
  } catch (error) {
    await saveAuditLog({ action: 'EXPORT_DATA', req, userId: req.userId, success: false });
    next(error);
  }
};

export const updatePrivacy = async (req, res, next) => {
  try {
    const userId = req.userId;
    const { profileVisibility, showOnlineStatus, allowMessageFrom, indexableBySearch } = req.body;
    const user = await User.findById(userId);
    if (!user) {
      return next(new AppError('User not found', 404, ErrorCodes.NOT_FOUND));
    }
    user.privacy = {
      ...user.privacy,
      ...(profileVisibility !== undefined ? { profileVisibility } : {}),
      ...(showOnlineStatus !== undefined ? { showOnlineStatus } : {}),
      ...(allowMessageFrom !== undefined ? { allowMessageFrom } : {}),
      ...(indexableBySearch !== undefined ? { indexableBySearch } : {}),
    };
    await user.save();
    return res.status(200).json({
      success: true,
      message: 'Privacy aggiornata',
      data: { privacy: user.privacy },
    });
  } catch (error) {
    next(error);
  }
};
