import express from 'express';
import { isAuth } from '../middlewares/isAuth.js';
import { isAdmin } from '../middlewares/isAdmin.js';
import { uploadAvatar, uploadPostMedia } from '../middlewares/uploadMiddleware.js';
import {
  createPost,
  getPostAIAnalysis,
  getPostById,
  updateProfilePicture,
  likePost,
  sharePost,
  unsharePost,
  getFollowingPosts,
  getPostLikes,
  getTopInteractionsPosts,
  exportPollToCSV,
  votePoll,
  getLinkPreview,
  getUploadStatus,
  searchPosts,
  translatePostController,
  translateCommentController,
} from '../controllers/post/index.js';
import { getFeed } from '../controllers/feed.controller.js';
import { createReport } from '../controllers/report.controllers.js';
import { authLimiter, searchLimiter } from '../middlewares/rateLimiter.js';
import { createPostValidator } from '../middlewares/validators/post.validators.js';
import { searchQueryValidator } from '../middlewares/validators/search.validators.js';
import { validateRequest } from '../middlewares/validators/validateRequest.js';
import cacheRoute from '../middlewares/cacheMiddleware.js';
import { withExperiment } from '../middlewares/abMiddleware.js';
import contentModerator from '../middlewares/contentModerator.js';
import aiModerator from '../middlewares/aiModerator.js';
import requireTopicMembership from '../middlewares/topicAccess.middleware.js';

const router = express.Router();

router.post(
  '/create',
  isAuth,
  authLimiter,
  uploadPostMedia.fields([
    { name: 'file', maxCount: 1 },
    { name: 'files', maxCount: 10 },
  ]),
  createPostValidator,
  validateRequest,
  requireTopicMembership('publish'),
  contentModerator.contentModeratorMiddleware,
  aiModerator.aiModeratorMiddleware,
  createPost,
);
router.get('/feed', isAuth, withExperiment('feed_algorithm_v2'), cacheRoute(30), getFeed);
router.get('/feed/following', isAuth, getFollowingPosts);
router.get('/feed/top', isAuth, getTopInteractionsPosts);
router.put('/profile-picture', isAuth, uploadAvatar.single('file'), updateProfilePicture);
router.put('/:id/like', isAuth, authLimiter, requireTopicMembership('like'), likePost);
router.get('/:id/upload-status', isAuth, getUploadStatus);
router.get('/:id/likes', isAuth, getPostLikes);
router.get('/:id/poll/export', isAuth, exportPollToCSV);
router.post('/:id/poll/vote', isAuth, authLimiter, votePoll);
router.post('/preview-link', isAuth, getLinkPreview);
router.post('/report', isAuth, createReport);
router.get('/search', isAuth, searchQueryValidator, validateRequest, searchPosts);
// Public: get a single post by ID (for shared links / guest access)
router.get('/:id', getPostById);
// Translation endpoints (public, rate limited)
router.get('/:id/translate', searchLimiter, translatePostController);
router.get('/:id/comments/:commentId/translate', searchLimiter, translateCommentController);
router.get('/:id/ai-analysis', isAuth, isAdmin, getPostAIAnalysis);
// Share endpoint to register Ispira chain
router.post('/:id/share', isAuth, authLimiter, sharePost);
router.delete('/:id/share', isAuth, authLimiter, unsharePost);

export default router;
