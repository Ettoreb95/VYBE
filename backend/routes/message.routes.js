import express from 'express';
import { isAuth } from '../middlewares/isAuth.js';
import { uploadMessageFiles } from '../config/multerMessage.js';
import {
  getConversations,
  getOrCreateConversation,
  getMessages,
  sendMessage,
  deleteMessage,
  markAsRead,
} from '../controllers/message.controllers.js';

const router = express.Router();

router.get('/conversations', isAuth, getConversations);
router.post('/conversations/:userId', isAuth, getOrCreateConversation);
router.get('/:conversationId', isAuth, getMessages);
router.post('/:conversationId', isAuth, uploadMessageFiles, sendMessage);
router.delete('/:conversationId/:messageId', isAuth, deleteMessage);
router.put('/:conversationId/read', isAuth, markAsRead);

export default router;
