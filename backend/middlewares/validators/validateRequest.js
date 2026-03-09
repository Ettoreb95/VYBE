import { validationResult } from "express-validator";
import { ErrorCodes } from "../../utils/errorCodes.js";

export const validateRequest = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const formatted = errors.array().map((e) => ({
      field: e.path || e.param,
      message: e.msg,
    }));
    return res.status(400).json({
      success: false,
      message: "Dati non validi",
      code: ErrorCodes.VALIDATION_ERROR,
      data: { errors: formatted },
    });
  }
  next();
};

