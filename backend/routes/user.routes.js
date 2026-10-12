import express from 'express';
import { isAuth } from '../middlewares/isAuth.js';
import { checkTokenRevocation } from '../middlewares/checkTokenRevocation.js';
import { uploadAvatar } from '../middlewares/uploadMiddleware.js';
import privacyRouter from './privacy.routes.js';
import {
  getSettings,
  updateSettings,
  updateProfile,
  changePassword,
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
  getSharedPosts,
  getCommentedPosts,
  discoverUsers,
  uploadProfileImage,
} from '../controllers/user.controllers.js';
import { deleteAccount } from '../controllers/user.delete.controllers.js';
import { blockUser, unblockUser, muteUser, unmuteUser } from '../controllers/block.controllers.js';
import {
  getSecurityQuestionsStatus,
  setSecurityQuestions,
  disableSecurityQuestions,
} from '../controllers/securityQuestions.controllers.js';
import { authLimiter } from '../middlewares/rateLimiter.js';
import cacheRoute from '../middlewares/cacheMiddleware.js';

const router = express.Router();

router.get('/check-username', checkUsername);

router.use(isAuth); // Protect all routes
router.use('/privacy', privacyRouter);

router.get('/settings', getSettings);
router.post('/settings', updateSettings);
router.put('/profile', updateProfile);
router.put('/change-password', checkTokenRevocation, changePassword);
router.post('/profile-image', uploadAvatar.single('profileImage'), uploadProfileImage);
router.get('/security-questions/status', getSecurityQuestionsStatus);
router.post('/security-questions', setSecurityQuestions);
router.delete('/security-questions', disableSecurityQuestions);
router.post('/follow/:id', authLimiter, followUser);
router.post('/unfollow/:id', authLimiter, unfollowUser);
router.get('/followers/:id', getFollowers);
router.get('/following/:id', getFollowing);
router.get('/search', searchUsers);
router.get('/discover', discoverUsers);
router.get('/favorites', getFavorites);
router.post('/favorites', addFavorite);
router.delete('/favorites/:postId', removeFavorite);
router.get('/shared/:username', getSharedPosts);
router.get('/commented/:username', getCommentedPosts);
router.get('/:username', cacheRoute(60), getUserProfile);
router.delete('/me', isAuth, deleteAccount);

router.post('/block/:targetId', isAuth, blockUser);
router.delete('/block/:targetId', isAuth, unblockUser);
router.post('/mute/:targetId', isAuth, muteUser);
router.delete('/mute/:targetId', isAuth, unmuteUser);

export default router;
