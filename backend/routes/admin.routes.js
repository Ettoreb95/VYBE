import express from 'express';
import { isAuth } from '../middlewares/isAuth.js';
import { isAdmin } from '../middlewares/isAdmin.js';
import {
  getDashboardStats,
  getUsers,
  banUser,
  unbanUser,
  getPendingReports,
  resolveReport,
  deletePost,
  deleteComment,
} from '../controllers/admin.controller.js';

const router = express.Router();

router.use(isAuth);
router.use(isAdmin);

router.get('/dashboard', getDashboardStats);
router.get('/users', getUsers);
router.post('/users/:id/ban', banUser);
router.post('/users/:id/unban', unbanUser);

router.get('/reports/pending', getPendingReports);
router.post('/reports/:id/resolve', resolveReport);

router.delete('/posts/:id', deletePost);
router.delete('/comments/:id', deleteComment);

export default router;
