const multer = () => ({
  single: () => (req, _res, next) => {
    req.file = {
      fieldname: 'media',
      originalname: 'test.jpg',
      mimetype: 'image/jpeg',
      buffer: Buffer.alloc(10),
      size: 10,
    };
    next();
  },
  array: () => (req, _res, next) => {
    req.files = [];
    next();
  },
  none: () => (_req, _res, next) => next(),
});

multer.memoryStorage = () => ({});
multer.diskStorage = () => ({});

export default multer;
export { multer };
