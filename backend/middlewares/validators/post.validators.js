import { body } from 'express-validator';

const stripTags = (val) => (typeof val === 'string' ? val.replace(/<[^>]*>/g, '') : val);

const forbidScript = (val) => {
  if (typeof val !== 'string') return true;
  if (/<script[\s\S]*?>/i.test(val) || /javascript:/i.test(val)) {
    throw new Error('Contenuto non valido');
  }
  return true;
};

export const createPostValidator = [
  body('content')
    .optional({ nullable: true })
    .custom(forbidScript)
    .customSanitizer(stripTags)
    .trim()
    .isLength({ max: 500 })
    .withMessage('Il contenuto non può superare 500 caratteri'),
  body('postType')
    .optional({ nullable: true })
    .isString()
    .bail()
    .isIn(['insight', 'integrazione', 'visione', 'domanda', 'fonte', 'thread'])
    .withMessage('Tipo post non valido'),
  body('mediaType')
    .optional({ nullable: true })
    .isString()
    .isIn(['image', 'video', 'link', 'media', 'file'])
    .withMessage('Tipo media non valido'),
  body('mediaUrl')
    .optional({ nullable: true })
    .isString()
    .bail()
    .if((value, { req }) => (req.body?.mediaType || '').toLowerCase() === 'link')
    .isURL({ require_protocol: true })
    .withMessage('URL non valido'),
  body('integrationSourcePost')
    .optional({ nullable: true })
    .isString()
    .bail()
    .isMongoId()
    .withMessage('Post sorgente integrazione non valido'),
  body('files')
    .optional({ nullable: true })
    .custom((_val, { req }) => {
      if (req.files && (Array.isArray(req.files.files) || Array.isArray(req.files.file))) {
        return true;
      }
      return true;
    }),
  body('file')
    .optional({ nullable: true })
    .custom((_val, { req }) => {
      if (req.files && (Array.isArray(req.files.file) || Array.isArray(req.files.files))) {
        return true;
      }
      return true;
    }),
];
