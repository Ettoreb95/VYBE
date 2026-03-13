import Notification from '../models/notification.model.js';
import AppError from '../utils/AppError.js';
import { ErrorCodes } from '../utils/errorCodes.js';
import mongoose from 'mongoose';
import { cache } from '../config/redis.js';

const PAGE_SIZE = 20;

export const getNotifications = async (req, res, next) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return next(new AppError('Authentication required', 401, ErrorCodes.UNAUTHORIZED));
    }

    const { cursor } = req.query;
    const filter = { recipient: userId };
    if (cursor && mongoose.isValidObjectId(cursor)) {
      filter._id = { $lt: cursor };
    }

    const items = await Notification.find(filter)
      .sort({ _id: -1 })
      .limit(PAGE_SIZE + 1)
      .populate('sender', 'username profileImage')
      .lean();

    const hasMore = items.length > PAGE_SIZE;
    if (hasMore) items.pop();
    const nextCursor = hasMore ? items[items.length - 1]._id : null;

    return res.status(200).json({
      success: true,
      message: 'Notifications fetched',
      data: {
        notifications: items,
        nextCursor,
        hasMore,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getUnreadCount = async (req, res, next) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return next(new AppError('Authentication required', 401, ErrorCodes.UNAUTHORIZED));
    }

    try {
      const cached = await cache.get(`notif_count:${userId}`);
      if (cached) {
        res.setHeader('X-Cache', 'HIT');
        return res.status(200).json({
          success: true,
          message: 'Unread count fetched',
          data: cached,
        });
      }
    } catch {}

    const count = await Notification.countDocuments({ recipient: userId, read: false });
    const payload = { count };
    try {
      await cache.set(`notif_count:${userId}`, payload, 15);
    } catch {}
    res.setHeader('X-Cache', 'MISS');
    return res.status(200).json({
      success: true,
      message: 'Unread count fetched',
      data: payload,
    });
  } catch (error) {
    next(error);
  }
};

export const markAsRead = async (req, res, next) => {
  try {
    const userId = req.userId;
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return next(new AppError('Invalid notification id', 400, ErrorCodes.VALIDATION_ERROR));
    }

    const updated = await Notification.findOneAndUpdate(
      { _id: id, recipient: userId },
      { $set: { read: true } },
      { new: true },
    );

    if (!updated) {
      return next(new AppError('Notification not found', 404, ErrorCodes.NOT_FOUND));
    }

    try {
      await cache.del(`notif_count:${userId}`);
    } catch {}
    return res.status(200).json({
      success: true,
      message: 'Notification marked as read',
      data: { notification: updated },
    });
  } catch (error) {
    next(error);
  }
};

export const markAllAsRead = async (req, res, next) => {
  try {
    const userId = req.userId;
    const result = await Notification.updateMany(
      { recipient: userId, read: false },
      { $set: { read: true } },
    );

    try {
      await cache.del(`notif_count:${userId}`);
    } catch {}
    return res.status(200).json({
      success: true,
      message: 'All notifications marked as read',
      data: { modifiedCount: result.modifiedCount || result.nModified || 0 },
    });
  } catch (error) {
    next(error);
  }
};

export const deleteNotification = async (req, res, next) => {
  try {
    const userId = req.userId;
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return next(new AppError('Invalid notification id', 400, ErrorCodes.VALIDATION_ERROR));
    }

    const deleted = await Notification.findOneAndDelete({ _id: id, recipient: userId });
    if (!deleted) {
      return next(new AppError('Notification not found', 404, ErrorCodes.NOT_FOUND));
    }

    return res.status(200).json({
      success: true,
      message: 'Notification deleted',
      data: { _id: id },
    });
  } catch (error) {
    next(error);
  }
};

export const deleteAll = async (req, res, next) => {
  try {
    const userId = req.userId;
    const result = await Notification.deleteMany({ recipient: userId });
    return res.status(200).json({
      success: true,
      message: 'All notifications deleted',
      data: { deletedCount: result.deletedCount || 0 },
    });
  } catch (error) {
    next(error);
  }
};
