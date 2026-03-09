import { query } from "express-validator";

const escapeRegex = (val) =>
  typeof val === "string" ? val.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") : val;

export const searchQueryValidator = [
  query("q")
    .isString()
    .withMessage("Query obbligatoria")
    .trim()
    .isLength({ max: 100 })
    .withMessage("La query non può superare 100 caratteri")
    .customSanitizer(escapeRegex),
];

