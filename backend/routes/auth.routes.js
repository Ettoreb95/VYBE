import express from "express";
import { signUp, signIn, logout, getMe } from "../controllers/auth.controllers.js";
import { isAuth } from "../middlewares/isAuth.js";

const router = express.Router();

router.post("/signup", signUp);
router.post("/signin", signIn);
router.post("/logout", logout);
router.get("/me", isAuth, getMe);

export default router;
