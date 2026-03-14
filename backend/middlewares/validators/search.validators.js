import { query } from 'express-validator';

const escapeRegex = (val) =>
  typeof val === 'string' ? val.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : val;

export const searchQueryValidator = [
  query('q')
    .isString()
    .withMessage('Query obbligatoria')
    .trim()
    .isLength({ max: 100 })
    .withMessage('La query non può superare 100 caratteri')
    .customSanitizer(escapeRegex),
  query('type')
    .optional()
    .isIn(['all', 'users', 'threads', 'topics', 'posts'])
    .withMessage('Tipo di ricerca non valido'),
  query('page')
    .optional()
    .toInt()
    .isInt({ min: 1 })
    .withMessage('Page deve essere ≥ 1'),
  query('limit')
    .optional()
    .toInt()
    .isInt({ min: 10, max: 50 })
    .withMessage('Limit deve essere tra 10 e 50'),
];
