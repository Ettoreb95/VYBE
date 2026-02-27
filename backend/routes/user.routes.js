import express from "express";
import { isAuth } from "../middlewares/isAuth.js";
import { getSettings, updateSettings, updateProfile, checkUsername, getUserProfile, followUser, unfollowUser, getFollowers, getFollowing, searchUsers } from "../controllers/user.controllers.js";

const router = express.Router();

router.use(isAuth); // Protect all routes

router.get("/settings", getSettings);
router.post("/settings", updateSettings);
router.put("/profile", updateProfile);
router.get("/check-username", checkUsername);
router.post("/follow/:id", followUser);
router.post("/unfollow/:id", unfollowUser);
router.get("/followers/:id", getFollowers);
router.get("/following/:id", getFollowing);
router.get("/search", searchUsers);
router.get("/:username", getUserProfile);

export default router;
