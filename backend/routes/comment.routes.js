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

const router = express.Router();

router.post(
  '/create',
  isAuth,
  authLimiter,
  createCommentValidator,
  validateRequest,
  contentModerator.contentModeratorMiddleware,
  createComment,
);
router.get('/:postId', isAuth, getComments);
router.delete('/:commentId', isAuth, authLimiter, deleteComment);
router.put('/:commentId', isAuth, authLimiter, editCommentValidator, validateRequest, editComment);
router.put('/:commentId/like', isAuth, authLimiter, likeComment);

export default router;
