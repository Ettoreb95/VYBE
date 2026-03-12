import { mediaQueue } from '../queues/mediaQueue.js';
import AppError from '../utils/AppError.js';
import { ErrorCodes } from '../utils/errorCodes.js';

export async function getMediaStatus(req, res, next) {
  try {
    const job = await mediaQueue.getJob(req.params.jobId);
    if (!job) {
      return next(new AppError('Job not found', 404, ErrorCodes.NOT_FOUND));
    }
    const state = await job.getState();
    const progress = job.progress || 0;
    return res.json({
      success: true,
      message: 'OK',
      data: { jobId: job.id, state, progress },
    });
  } catch (e) {
    return next(new AppError(e.message, 500, ErrorCodes.INTERNAL_ERROR));
  }
}
