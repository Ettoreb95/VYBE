import express from "express";
import { isAuth } from "../middlewares/isAuth.js";
import { 
    createComment, 
    getComments, 
    deleteComment, 
    editComment, 
    likeComment 
} from "../controllers/comment.controllers.js";

const router = express.Router();

router.post("/create", isAuth, createComment);
router.get("/:postId", isAuth, getComments);
router.delete("/:commentId", isAuth, deleteComment);
router.put("/:commentId", isAuth, editComment);
router.put("/:commentId/like", isAuth, likeComment);

export default router;
