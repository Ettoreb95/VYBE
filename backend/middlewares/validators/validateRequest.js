import { validationResult } from "express-validator";

export const validateRequest = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const formatted = errors.array().map((e) => ({
      field: e.param,
      message: e.msg,
    }));
    return res.status(400).json({
      success: false,
      message: "Dati non validi",
      data: { errors: formatted },
    });
  }
  next();
};

