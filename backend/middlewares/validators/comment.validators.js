import { body } from "express-validator";

const stripTags = (val) =>
  typeof val === "string" ? val.replace(/<[^>]*>/g, "") : val;

export const createCommentValidator = [
  body("content")
    .isString()
    .withMessage("Contenuto obbligatorio")
    .customSanitizer(stripTags)
    .trim()
    .isLength({ min: 1 })
    .withMessage("Contenuto obbligatorio")
    .isLength({ max: 300 })
    .withMessage("Il contenuto non può superare 300 caratteri"),
];

export const editCommentValidator = [...createCommentValidator];

