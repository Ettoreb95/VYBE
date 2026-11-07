import express from 'express';
import { isAuth } from '../middlewares/isAuth.js';
import {
  createComment,
  getComments,
  deleteComment,
  editComment,
  likeComment,
} from '../controllers/comment.controllers.js';
import { authLimiter } from '../middlewares/rateLimiter.js';
import {
  createCommentValidator,
  editCommentValidator,
} from '../middlewares/validators/comment.validators.js';
import { validateRequest } from '../middlewares/validators/validateRequest.js';
import contentModerator from '../middlewares/contentModerator.js';
import aiModerator from '../middlewares/aiModerator.js';
import requireTopicMembership, {
  resolveCommentTopicContext,
} from '../middlewares/topicAccess.middleware.js';

const router = express.Router();

router.post(
  '/create',
  isAuth,
  authLimiter,
  createCommentValidator,
  validateRequest,
  requireTopicMembership('comment'),
  contentModerator.contentModeratorMiddleware,
  aiModerator.aiModeratorMiddleware,
  createComment,
);
// Public: get comments for a post (for shared links / guest access)
router.get('/:postId', getComments);
// Il topic della DELETE è derivato dalla risorsa (commento → post), non
// richiesto al client: risolve il disallineamento UI/API che causava 400.
router.delete(
  '/:commentId',
  isAuth,
  authLimiter,
  resolveCommentTopicContext,
  requireTopicMembership('comment'),
  deleteComment,
);
router.put(
  '/:commentId',
  isAuth,
  authLimiter,
  editCommentValidator,
  validateRequest,
  requireTopicMembership('comment'),
  editComment,
);
router.put('/:commentId/like', isAuth, authLimiter, requireTopicMembership('like'), likeComment);

export default router;
