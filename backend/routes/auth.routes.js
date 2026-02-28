import express from "express";
import { signUp, signIn, logout, getMe } from "../controllers/auth.controllers.js";
import { isAuth } from "../middlewares/isAuth.js";
import { authLimiter } from "../middlewares/rateLimit.js";

const router = express.Router();

router.post("/signup", authLimiter, signUp);
router.post("/signin", authLimiter, signIn);
router.post("/logout", logout);
router.get("/me", isAuth, getMe);

export default router;
