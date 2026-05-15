import User from '../../models/user.model.js';
import Post from '../../models/post.model.js';
import AppError from '../../utils/AppError.js';
import { ErrorCodes } from '../../utils/errorCodes.js';
import { fetchUrlMetadata } from '../../utils/urlMetadata.js';
import logger from '../../utils/logger.js';
import {
  detectLanguage,
  translatePost as translatePostService,
  translateText,
} from '../../services/translator.js';
import { cloudinary } from '../../config/cloudinary.js';
import { mediaUploadQueue } from '../../queues/mediaUploadQueue.js';

export const updateProfilePicture = async (req, res, next) => {
  try {
    const userId = req.userId;
    if (!req.file) {
      return next(new AppError('No file uploaded', 400, ErrorCodes.VALIDATION_ERROR));
    }

    const uploadedUrl = req.file.path || null;
    const uploadedPublicId = req.file.filename || null;
    if (!uploadedUrl) {
      return next(
        new AppError(
          'Failed to upload profile picture. Please try again.',
          500,
          ErrorCodes.INTERNAL_ERROR,
        ),
      );
    }

    const current = await User.findById(userId).select('profileImagePublicId');
    const oldPublicId = current?.profileImagePublicId || null;
    await User.findByIdAndUpdate(
      userId,
      { profileImage: uploadedUrl, profileImagePublicId: uploadedPublicId || null },
      { new: true },
    );
    if (oldPublicId && oldPublicId !== uploadedPublicId) {
      await cloudinary.uploader.destroy(oldPublicId).catch(() => {});
    }
    res.status(200).json({
      success: true,
      profileImage: uploadedUrl,
      message: 'Profile picture updated successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const deleteMedia = async (publicId, resourceType) => {
  if (!publicId) return;
  const options = resourceType ? { resource_type: resourceType } : undefined;
  await cloudinary.uploader.destroy(publicId, options);
};

export const getLinkPreview = async (req, res, next) => {
  try {
    const { url } = req.body;
    if (!url) {
      return next(new AppError('URL is required', 400, ErrorCodes.VALIDATION_ERROR));
    }
    const metadata = await fetchUrlMetadata(url);
    res.status(200).json({
      success: true,
      metadata,
    });
  } catch (error) {
    logger.warn(`Failed to fetch metadata for ${req.body.url}: ${error.message}`);
    res.status(200).json({
      success: false,
      message: 'Could not fetch link preview',
      metadata: { url: req.body.url },
    });
  }
};

export const getUploadStatus = async (req, res, next) => {
  try {
    const postId = req.params.id;
    const job = await mediaUploadQueue.getJob(postId);
    if (!job) {
      return res.status(404).json({ success: false, status: 'not_found', postId });
    }
    const status = await job.getState();
    return res.status(200).json({ success: true, status, postId });
  } catch (error) {
    return next(new AppError(error.message, 500, ErrorCodes.INTERNAL_ERROR));
  }
};

export const translatePostController = async (req, res, next) => {
  try {
    const { id } = req.params;
    const targetLang = String(req.query.lang || req.preferredLang || 'en').split('-')[0];
    const post = await Post.findById(id)
      .populate('author', 'username profileImage')
      .populate({
        path: 'comments',
        options: { sort: { createdAt: -1 } },
        populate: { path: 'author', select: 'username profileImage' },
      });
    if (!post) {
      return next(new AppError('Post not found', 404, ErrorCodes.NOT_FOUND));
    }
    const translated = await translatePostService(post.toObject(), targetLang);
    const sourceLang =
      post.language && post.language !== 'unknown'
        ? post.language
        : await detectLanguage(post.content || '');
    res.setHeader('X-Translation-Source', 'libretranslate');
    res.setHeader('X-Source-Lang', sourceLang || 'unknown');
    return res.status(200).json({
      success: true,
      message: 'Translated',
      post: translated,
    });
  } catch (error) {
    next(error);
  }
};

export const translateCommentController = async (req, res, next) => {
  try {
    const { id, commentId } = req.params;
    const targetLang = String(req.query.lang || req.preferredLang || 'en').split('-')[0];
    const post = await Post.findById(id).select('_id');
    if (!post) {
      return next(new AppError('Post not found', 404, ErrorCodes.NOT_FOUND));
    }
    const commentDoc = await (
      await import('../../models/comment.model.js')
    ).default.findById(commentId);
    if (!commentDoc || String(commentDoc.post) !== String(post._id)) {
      return next(new AppError('Comment not found', 404, ErrorCodes.NOT_FOUND));
    }
    const sourceLang =
      commentDoc.language && commentDoc.language !== 'unknown'
        ? commentDoc.language
        : await detectLanguage(commentDoc.content || '');
    // FIX: rimosso doppio await (era: await await translateText(...))
    const translated = await translateText(commentDoc.content || '', targetLang, sourceLang);
    res.setHeader('X-Translation-Source', 'libretranslate');
    res.setHeader('X-Source-Lang', sourceLang || 'unknown');
    return res.status(200).json({
      success: true,
      message: 'Translated',
      comment: {
        ...commentDoc.toObject(),
        originalContent: commentDoc.content || '',
        content: translated,
      },
    });
  } catch (error) {
    next(error);
  }
};
