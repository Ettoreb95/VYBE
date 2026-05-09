import express from 'express';
import { isAuth } from '../middlewares/isAuth.js';
import { upload } from '../middlewares/multer.js';
import privacyRouter from './privacy.routes.js';
import {
  getSettings,
  updateSettings,
  updateProfile,
  checkUsername,
  getUserProfile,
  followUser,
  unfollowUser,
  getFollowers,
  getFollowing,
  searchUsers,
  getFavorites,
  addFavorite,
  removeFavorite,
  discoverUsers,
  uploadProfileImage,
} from '../controllers/user.controllers.js';
import { deleteAccount } from '../controllers/user.delete.controllers.js';
import { blockUser, unblockUser, muteUser, unmuteUser } from '../controllers/block.controllers.js';
import { authLimiter } from '../middlewares/rateLimiter.js';
import cacheRoute from '../middlewares/cacheMiddleware.js';

const router = express.Router();

router.get('/check-username', checkUsername);

router.use(isAuth); // Protect all routes
router.use('/privacy', privacyRouter);

router.get('/settings', getSettings);
router.post('/settings', updateSettings);
router.put('/profile', updateProfile);
router.post('/profile-image', upload.single('profileImage'), uploadProfileImage);
router.post('/follow/:id', authLimiter, followUser);
router.post('/unfollow/:id', authLimiter, unfollowUser);
router.get('/followers/:id', getFollowers);
router.get('/following/:id', getFollowing);
router.get('/search', searchUsers);
router.get('/discover', discoverUsers);
router.get('/favorites', getFavorites);
router.post('/favorites', addFavorite);
router.delete('/favorites/:postId', removeFavorite);
router.get('/:username', cacheRoute(60), getUserProfile);
router.delete('/me', isAuth, deleteAccount);

router.post('/block/:targetId', isAuth, blockUser);
router.delete('/block/:targetId', isAuth, unblockUser);
router.post('/mute/:targetId', isAuth, muteUser);
router.delete('/mute/:targetId', isAuth, unmuteUser);

export default router;
