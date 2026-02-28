import express from "express";
import { getHealth, getDbHealth } from "../controllers/health.controllers.js";

const router = express.Router();

router.get("/", getHealth);
router.get("/db", getDbHealth);

export default router;
