import { Router } from "express";
import { isAuth } from "../middlewares/isAuth.js";
import {
  getNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  deleteAll,
} from "../controllers/notification.controller.js";

const router = Router();

router.use(isAuth);

router.get("/", getNotifications);
router.get("/unread-count", getUnreadCount);
router.patch("/:id/read", markAsRead);
router.patch("/read-all", markAllAsRead);
router.delete("/:id", deleteNotification);
router.delete("/", deleteAll);

export default router;

