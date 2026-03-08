import express from "express";
import { isAuth } from "../middlewares/isAuth.js";
import { markAsRead } from "../controllers/message.controllers.js";

const router = express.Router();

router.put("/:conversationId/read", isAuth, markAsRead);

export default router;
