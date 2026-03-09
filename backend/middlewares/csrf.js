import crypto from "crypto";
import { ErrorCodes } from "../utils/errorCodes.js";

const CSRF_COOKIE_NAME = "csrf-token";
const ONE_HOUR_MS = 60 * 60 * 1000;

export const generateCsrfToken = () => crypto.randomBytes(32).toString("hex");

export const setCsrfCookie = (res, token) => {
  res.cookie(CSRF_COOKIE_NAME, token, {
    httpOnly: false,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: ONE_HOUR_MS,
  });
};

export const getCsrfToken = async (req, res) => {
  try {
    let token = req.cookies?.[CSRF_COOKIE_NAME];
    if (!token) {
      token = generateCsrfToken();
      setCsrfCookie(res, token);
    }
    return res.status(200).json({
      success: true,
      message: "CSRF token issued",
      data: { token },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      code: ErrorCodes.INTERNAL_ERROR,
      message: "Internal Server Error",
    });
  }
};

export const verifyCsrf = (req, res, next) => {
  const method = req.method?.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return next();
  }
  const fullPath = `${req.baseUrl || ""}${req.path || ""}`;
  if (fullPath === "/api/v1/auth/refresh") {
    return next();
  }

  const cookieToken = req.cookies?.[CSRF_COOKIE_NAME];
  const headerToken = req.get("x-csrf-token");

  if (cookieToken && headerToken && cookieToken === headerToken) {
    return next();
  }

  return res.status(403).json({
    success: false,
    code: ErrorCodes.FORBIDDEN,
    message: "Invalid CSRF token",
  });
};

