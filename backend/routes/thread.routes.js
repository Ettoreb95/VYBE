import express from "express";
import { isAuth } from "../middlewares/isAuth.js";
import { getSubscribedThreads, getFriendThreads, markThreadAsRead, hideThread, unhideThread, getSubscribedThreadsByEngagement, getFriendsContent } from "../controllers/thread.controllers.js";

const router = express.Router();

router.get("/subscribed", isAuth, getSubscribedThreads);
router.get("/subscribed-by-engagement", isAuth, getSubscribedThreadsByEngagement);
router.get("/friends", isAuth, getFriendThreads);
router.get("/friends-content", isAuth, getFriendsContent);
router.put("/:threadId/read", isAuth, markThreadAsRead);
router.put("/:threadId/hide", isAuth, hideThread);
router.put("/:threadId/unhide", isAuth, unhideThread);

export default router;
