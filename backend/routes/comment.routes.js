import express from 'express';
import { isAuth } from '../middlewares/isAuth.js';
import {
  createComment,
  getComments,
  deleteComment,
  editComment,
  likeComment,
} from '../controllers/comment.controllers.js';
import { writeLimiter } from '../middlewares/rateLimit.js';
import {
  createCommentValidator,
  editCommentValidator,
} from '../middlewares/validators/comment.validators.js';
import { validateRequest } from '../middlewares/validators/validateRequest.js';

const router = express.Router();

router.post(
  '/create',
  isAuth,
  writeLimiter,
  createCommentValidator,
  validateRequest,
  createComment,
);
router.get('/:postId', isAuth, getComments);
router.delete('/:commentId', isAuth, writeLimiter, deleteComment);
router.put('/:commentId', isAuth, writeLimiter, editCommentValidator, validateRequest, editComment);
router.put('/:commentId/like', isAuth, writeLimiter, likeComment);

export default router;
