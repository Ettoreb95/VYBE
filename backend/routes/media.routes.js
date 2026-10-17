import express from 'express';
import { isAuth } from '../middlewares/isAuth.js';
import { getMediaStatus } from '../controllers/media.controllers.js';
import { uploadImage, uploadVideo } from '../middlewares/upload.middleware.js';
import {
  uploadImage as uploadImageService,
  uploadVideo as uploadVideoService,
  deleteMedia,
  transformUrl,
} from '../services/media.service.js';
import AppError from '../utils/AppError.js';
import { ErrorCodes } from '../utils/errorCodes.js';

const router = express.Router();

router.get('/transform', async (req, res, next) => {
  try {
    const url = String(req.query?.url || '').trim();
    const w = req.query?.w;
    const h = req.query?.h;
    const format = String(req.query?.format || '').trim() || undefined;
    if (!url) {
      return next(new AppError('url is required', 400, ErrorCodes.VALIDATION_ERROR));
    }
    const out = transformUrl(url, { w, h, format });
    if (!out) {
      return next(
        new AppError('Transform provider not configured', 500, ErrorCodes.INTERNAL_ERROR),
      );
    }
    return res.json({ success: true, message: 'OK', data: { url: out } });
  } catch (e) {
    return next(new AppError(e.message, 500, ErrorCodes.INTERNAL_ERROR));
  }
});

// Tutti gli endpoint di upload/gestione media richiedono autenticazione.
// /transform resta pubblico: è una pura riscrittura di URL, non accede a risorse utente.
router.use(isAuth);

router.post('/upload/image', uploadImage, async (req, res, next) => {
  try {
    const file = req.file;
    if (!file?.buffer) {
      return next(new AppError('file is required', 400, ErrorCodes.VALIDATION_ERROR));
    }
    const uploaded = await uploadImageService(file.buffer, { folder: 'media/images' });
    return res.status(201).json({
      success: true,
      message: 'Image uploaded',
      data: {
        url: uploaded.url,
        publicId: uploaded.publicId,
        width: uploaded.width,
        height: uploaded.height,
      },
    });
  } catch (e) {
    return next(new AppError(e.message, 500, ErrorCodes.INTERNAL_ERROR));
  }
});

router.post('/upload/video', uploadVideo, async (req, res, next) => {
  try {
    const file = req.file;
    if (!file?.buffer) {
      return next(new AppError('file is required', 400, ErrorCodes.VALIDATION_ERROR));
    }
    const uploaded = await uploadVideoService(file.buffer, { folder: 'media/videos' });
    return res.status(201).json({
      success: true,
      message: 'Video uploaded',
      data: {
        url: uploaded.url,
        publicId: uploaded.publicId,
        duration: uploaded.duration,
        thumbnail: uploaded.thumbnail,
      },
    });
  } catch (e) {
    return next(new AppError(e.message, 500, ErrorCodes.INTERNAL_ERROR));
  }
});

router.delete('/:publicId', async (req, res, next) => {
  try {
    const publicId = String(req.params.publicId || '').trim();
    if (!publicId) {
      return next(new AppError('publicId is required', 400, ErrorCodes.VALIDATION_ERROR));
    }
    const ok = await deleteMedia(publicId);
    return res.json({
      success: true,
      message: ok ? 'Deleted' : 'Not found',
      data: { deleted: ok },
    });
  } catch (e) {
    return next(new AppError(e.message, 500, ErrorCodes.INTERNAL_ERROR));
  }
});

router.get('/status/:jobId', getMediaStatus);

export default router;
