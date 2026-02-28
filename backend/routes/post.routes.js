import express from "express";
import { isAuth } from "../middlewares/isAuth.js";
import { upload } from "../middlewares/multer.js";
import { createPost, getPosts, updateProfilePicture, likePost, getFollowingPosts, getPostLikes } from "../controllers/post.controllers.js";
import { writeLimiter } from "../middlewares/rateLimit.js";

const router = express.Router();

router.post("/create", isAuth, writeLimiter, upload.single("file"), createPost);
router.get("/feed", isAuth, getPosts);
router.get("/feed/following", isAuth, getFollowingPosts);
router.put("/profile-picture", isAuth, upload.single("file"), updateProfilePicture);
router.put("/:id/like", isAuth, writeLimiter, likePost);
router.get("/:id/likes", isAuth, getPostLikes);

export default router;
