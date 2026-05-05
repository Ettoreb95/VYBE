import { body } from 'express-validator';

const stripTags = (val) => (typeof val === 'string' ? val.replace(/<[^>]*>/g, '') : val);

export const registerValidator = [
  body('email').isEmail().withMessage('Email non valida').normalizeEmail(),
  body('password')
    .isString()
    .withMessage('Password obbligatoria')
    .isLength({ min: 8 })
    .withMessage('La password deve avere almeno 8 caratteri')
    .matches(/[A-Z]/)
    .withMessage('La password deve contenere almeno una maiuscola')
    .matches(/\d/)
    .withMessage('La password deve contenere almeno un numero')
    .matches(/[!@#$%^&*()_+[\]{};:'",.<>/?\\|`~-]/)
    .withMessage('La password deve contenere almeno un carattere speciale'),
  body('username')
    .isString()
    .withMessage('Username obbligatorio')
    .customSanitizer(stripTags)
    .trim()
    .isLength({ min: 3, max: 30 })
    .withMessage('Username deve essere tra 3 e 30 caratteri')
    .matches(/^[A-Za-z0-9_]+$/)
    .withMessage('Username può contenere solo lettere, numeri e underscore'),
];

export const loginValidator = [
  body('email').isEmail().withMessage('Email non valida').normalizeEmail(),
  body('password')
    .isString()
    .withMessage('Password obbligatoria')
    .notEmpty()
    .withMessage('Password obbligatoria'),
];

export const verifyEmailValidator = [
  body('email').isEmail().withMessage('Email non valida').normalizeEmail(),
  body('otp')
    .isString()
    .withMessage('OTP obbligatorio')
    .trim()
    .matches(/^\d{6}$/)
    .withMessage('OTP non valido (6 cifre)'),
];

export const resendVerificationValidator = [
  body('email').isEmail().withMessage('Email non valida').normalizeEmail(),
];
