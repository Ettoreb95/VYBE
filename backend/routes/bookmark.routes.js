import express from 'express';
import {
  addBookmark,
  removeBookmark,
  getBookmarks,
} from '../controllers/bookmark.controllers.js';
import { isAuth } from '../middlewares/isAuth.js';

const router = express.Router();

// GET  /api/bookmarks         — lista bookmark paginata
router.get('/', isAuth, getBookmarks);

// POST /api/bookmarks/:postId — aggiungi bookmark
router.post('/:postId', isAuth, addBookmark);

// DELETE /api/bookmarks/:postId — rimuovi bookmark
router.delete('/:postId', isAuth, removeBookmark);

export default router;
