import { body } from "express-validator";

const stripTags = (val) =>
  typeof val === "string" ? val.replace(/<[^>]*>/g, "") : val;

const forbidScript = (val) => {
  if (typeof val !== "string") return true;
  if (/<script[\s\S]*?>/i.test(val) || /javascript:/i.test(val)) {
    throw new Error("Contenuto non valido");
  }
  return true;
};

export const createPostValidator = [
  body("content")
    .optional({ nullable: true })
    .custom(forbidScript)
    .customSanitizer(stripTags)
    .trim()
    .isLength({ max: 500 })
    .withMessage("Il contenuto non può superare 500 caratteri"),
];

