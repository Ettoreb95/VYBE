import express from "express";
import AppError from "../utils/AppError.js";
import { ErrorCodes } from "../utils/errorCodes.js";

const router = express.Router();

const BASE_URL = process.env.PYTHON_SERVICE_URL || "http://localhost:8000";

router.get("/translate/thread/:threadId", async (req, res, next) => {
  try {
    const { threadId } = req.params;
    const { lang } = req.query;
    const url = new URL(`${BASE_URL}/api/translate/thread/${encodeURIComponent(threadId)}`);
    if (lang) url.searchParams.set("lang", String(lang));

    const r = await fetch(url.toString(), {
      headers: {
        "Accept": "application/json",
        "Accept-Language": req.headers["accept-language"] || ""
      }
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      const message = data?.detail || "Errore dal servizio Python";
      return next(new AppError(message, r.status, ErrorCodes.INTERNAL_ERROR));
    }
    return res.status(200).json({ success: true, message: "OK", data });
  } catch (_err) {
    next(new AppError("Errore interno (proxy python)", 500, ErrorCodes.INTERNAL_ERROR));
  }
});

router.patch("/user/language", async (req, res, next) => {
  try {
    const url = `${BASE_URL}/api/translate/user/language`;
    const r = await fetch(url, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json"
      },
      body: JSON.stringify(req.body || {})
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      const message = data?.detail || "Errore dal servizio Python";
      return next(new AppError(message, r.status, ErrorCodes.INTERNAL_ERROR));
    }
    return res.status(200).json({ success: true, message: "OK", data });
  } catch (_err) {
    next(new AppError("Errore interno (proxy python)", 500, ErrorCodes.INTERNAL_ERROR));
  }
});

export default router;
