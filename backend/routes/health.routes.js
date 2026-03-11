import express from "express";
import { getHealth, getDbHealth, getDeepHealth } from "../controllers/health.controllers.js";

const router = express.Router();

router.get("/", getHealth);
router.get("/db", getDbHealth);
router.get("/deep", getDeepHealth);

export default router;
