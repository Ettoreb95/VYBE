import User from '../models/user.model.js';
import Post from '../models/post.model.js';
import AppError from '../utils/AppError.js';
import { ErrorCodes } from '../utils/errorCodes.js';

export const addBookmark = async (req, res, next) => {
  try {
    const userId = req.userId;
    const { postId } = req.params;

    const post = await Post.findById(postId);
    if (!post) {
      return next(new AppError('Post not found', 404, ErrorCodes.NOT_FOUND));
    }

    await User.findByIdAndUpdate(userId, {
      $addToSet: { bookmarks: postId },
    });

    return res.status(200).json({ success: true, message: 'Post bookmarked' });
  } catch (error) {
    next(error);
  }
};

export const removeBookmark = async (req, res, next) => {
  try {
    const userId = req.userId;
    const { postId } = req.params;

    await User.findByIdAndUpdate(userId, {
      $pull: { bookmarks: postId },
    });

    return res.status(200).json({ success: true, message: 'Bookmark removed' });
  } catch (error) {
    next(error);
  }
};

export const getBookmarks = async (req, res, next) => {
  try {
    const userId = req.userId;
    const limit = Math.min(parseInt(req.query.limit) || 20, 100);
    const cursor = req.query.cursor || null;

    const user = await User.findById(userId).select('bookmarks');
    if (!user) {
      return next(new AppError('User not found', 404, ErrorCodes.NOT_FOUND));
    }

    let bookmarkIds = user.bookmarks || [];

    // Cursor-based: prendi solo gli ID dopo il cursor
    if (cursor) {
      const cursorIndex = bookmarkIds.findIndex((id) => id.toString() === cursor);
      if (cursorIndex !== -1) bookmarkIds = bookmarkIds.slice(cursorIndex + 1);
    }

    const page = bookmarkIds.slice(0, limit + 1);
    const hasMore = page.length > limit;
    if (hasMore) page.pop();

    const posts = await Post.find({ _id: { $in: page } })
      .populate('author', 'username profileImage')
      .lean();

    const nextCursor = hasMore ? page[page.length - 1]._id : null;

    return res.status(200).json({
      success: true,
      posts,
      nextCursor,
      hasMore,
    });
  } catch (error) {
    next(error);
  }
};
