import express from 'express';
import { isAuth } from '../middlewares/isAuth.js';
import { upload } from '../middlewares/multer.js';
import {
  createPost,
  getPosts,
  updateProfilePicture,
  likePost,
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
import { createReport } from '../controllers/report.controllers.js';
import { writeLimiter, translationLimiter } from '../middlewares/rateLimit.js';
import { createPostValidator } from '../middlewares/validators/post.validators.js';
import { searchQueryValidator } from '../middlewares/validators/search.validators.js';
import { validateRequest } from '../middlewares/validators/validateRequest.js';
import cacheRoute from '../middlewares/cacheMiddleware.js';
import { withExperiment } from '../middlewares/abMiddleware.js';

const router = express.Router();

router.post(
  '/create',
  isAuth,
  writeLimiter,
  upload.single('file'),
  createPostValidator,
  validateRequest,
  createPost,
);
router.get('/feed', isAuth, withExperiment('feed_algorithm_v2'), cacheRoute(30), getPosts);
router.get('/feed/following', isAuth, getFollowingPosts);
router.get('/feed/top', isAuth, getTopInteractionsPosts);
router.put('/profile-picture', isAuth, upload.single('file'), updateProfilePicture);
router.put('/:id/like', isAuth, writeLimiter, likePost);
router.get('/:id/upload-status', isAuth, getUploadStatus);
router.get('/:id/likes', isAuth, getPostLikes);
router.get('/:id/poll/export', isAuth, exportPollToCSV);
router.post('/:id/poll/vote', isAuth, writeLimiter, votePoll);
router.post('/preview-link', isAuth, getLinkPreview);
router.post('/report', isAuth, createReport);
router.get('/search', isAuth, searchQueryValidator, validateRequest, searchPosts);
// Translation endpoints (public, rate limited)
router.get('/:id/translate', translationLimiter, translatePostController);
router.get('/:id/comments/:commentId/translate', translationLimiter, translateCommentController);

export default router;
