import express from "express";
import { isAuth } from "../middlewares/isAuth.js";
import { createComment, getComments } from "../controllers/comment.controllers.js";

const router = express.Router();

router.post("/create", isAuth, createComment);
router.get("/:postId", isAuth, getComments);

export default router;
