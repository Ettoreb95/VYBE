import Report from '../models/report.model.js';
import AppError from '../utils/AppError.js';
import { ErrorCodes } from '../utils/errorCodes.js';

export const createReport = async (req, res, next) => {
  try {
    const reporter = req.userId;
    const { targetType, targetId, reason, description } = req.body;

    if (!targetType || !targetId || !reason) {
      return next(
        new AppError(
          'targetType, targetId and reason are required',
          400,
          ErrorCodes.VALIDATION_ERROR,
        ),
      );
    }

    // Previeni report duplicati
    const existing = await Report.findOne({ reporter, targetId });
    if (existing) {
      return res.status(200).json({ success: true, message: 'Already reported' });
    }

    const report = await Report.create({
      reporter,
      targetType,
      targetId,
      reason,
      description: description || null,
    });

    return res.status(201).json({
      success: true,
      message: 'Report submitted',
      reportId: report._id,
    });
  } catch (error) {
    next(error);
  }
};
