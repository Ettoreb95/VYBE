import express from "express";
import { isAuth } from "../middlewares/isAuth.js";
import { getSettings, updateSettings, updateProfile, checkUsername, getUserProfile, followUser, unfollowUser, getFollowers, getFollowing, searchUsers, getFavorites, addFavorite, removeFavorite } from "../controllers/user.controllers.js";
import { writeLimiter } from "../middlewares/rateLimit.js";

const router = express.Router();

router.use(isAuth); // Protect all routes

router.get("/settings", getSettings);
router.post("/settings", updateSettings);
router.put("/profile", updateProfile);
router.get("/check-username", checkUsername);
router.post("/follow/:id", writeLimiter, followUser);
router.post("/unfollow/:id", writeLimiter, unfollowUser);
router.get("/followers/:id", getFollowers);
router.get("/following/:id", getFollowing);
router.get("/search", searchUsers);
router.get("/favorites", getFavorites);
router.post("/favorites", addFavorite);
router.delete("/favorites/:postId", removeFavorite);
router.get("/:username", getUserProfile);

export default router;
