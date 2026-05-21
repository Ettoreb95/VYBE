import express from 'express';
import {
  blockUser,
  unblockUser,
  muteUser,
  unmuteUser,
} from '../controllers/block.controllers.js';
import { isAuth } from '../middlewares/isAuth.js';

const router = express.Router();

// POST   /api/block/:targetId   — blocca utente
router.post('/:targetId', isAuth, blockUser);

// DELETE /api/block/:targetId   — sblocca utente
router.delete('/:targetId', isAuth, unblockUser);

// POST   /api/block/:targetId/mute   — silenzia utente
router.post('/:targetId/mute', isAuth, muteUser);

// DELETE /api/block/:targetId/mute   — de-silenzia utente
router.delete('/:targetId/mute', isAuth, unmuteUser);

export default router;
