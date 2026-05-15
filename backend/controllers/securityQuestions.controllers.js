import bcrypt from 'bcrypt';
import AppError from '../utils/AppError.js';
import { ErrorCodes } from '../utils/errorCodes.js';
import UserRepository from '../repositories/user.repository.js';
import authService from '../services/auth/index.js';

const ALLOWED_QUESTION_IDS = new Set([
  'birth_city',
  'first_pet',
  'first_school',
  'favorite_teacher',
  'childhood_nickname',
  'first_job',
]);

const normalizeAnswer = (value) =>
  String(value || '')
    .trim()
    .toLowerCase();

export const getSecurityQuestionsStatus = async (req, res, next) => {
  try {
    const userId = req.userId;
    const user = await UserRepository.findByIdWithSelect(
      userId,
      '+securityQuestionsEnabled +securityQuestionsUpdatedAt +securityQuestions',
    );
    if (!user) throw new AppError('User not found', 404, ErrorCodes.NOT_FOUND);

    const questionsCount = Array.isArray(user.securityQuestions)
      ? user.securityQuestions.length
      : 0;
    return res.status(200).json({
      success: true,
      message: 'Security questions status',
      data: {
        enabled: Boolean(user.securityQuestionsEnabled),
        questionsCount,
        updatedAt: user.securityQuestionsUpdatedAt || null,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const setSecurityQuestions = async (req, res, next) => {
  try {
    const userId = req.userId;
    const currentPassword = String(req.body?.currentPassword || '');
    const questions = Array.isArray(req.body?.questions) ? req.body.questions : [];

    if (!currentPassword) {
      throw new AppError('Current password required', 400, ErrorCodes.VALIDATION_ERROR);
    }
    if (questions.length < 2 || questions.length > 3) {
      throw new AppError('Invalid questions payload', 400, ErrorCodes.VALIDATION_ERROR);
    }

    const normalized = questions.map((q) => ({
      questionId: String(q?.questionId || '').trim(),
      answer: normalizeAnswer(q?.answer),
    }));

    for (const q of normalized) {
      if (!q.questionId || !ALLOWED_QUESTION_IDS.has(q.questionId)) {
        throw new AppError('Invalid question', 400, ErrorCodes.VALIDATION_ERROR);
      }
      if (!q.answer || q.answer.length < 2) {
        throw new AppError('Invalid answer', 400, ErrorCodes.VALIDATION_ERROR);
      }
    }

    const uniqueIds = new Set(normalized.map((q) => q.questionId));
    if (uniqueIds.size !== normalized.length) {
      throw new AppError('Duplicate questions', 400, ErrorCodes.VALIDATION_ERROR);
    }

    const user = await UserRepository.findByIdWithSelect(userId, '+password +securityQuestions');
    if (!user) throw new AppError('User not found', 404, ErrorCodes.NOT_FOUND);

    const ok = await bcrypt.compare(String(currentPassword), String(user.password || ''));
    if (!ok) throw new AppError('Invalid current password', 400, ErrorCodes.INVALID_CREDENTIALS);

    const hashedQuestions = await Promise.all(
      normalized.map(async (q) => ({
        questionId: q.questionId,
        answerHash: await bcrypt.hash(q.answer, 12),
      })),
    );

    user.securityQuestionsEnabled = true;
    user.securityQuestions = hashedQuestions;
    user.securityQuestionsUpdatedAt = new Date();
    await UserRepository.save(user, { validateBeforeSave: false });

    return res.status(200).json({
      success: true,
      message: 'Security questions updated',
      data: { enabled: true, questionsCount: hashedQuestions.length },
    });
  } catch (error) {
    next(error);
  }
};

export const disableSecurityQuestions = async (req, res, next) => {
  try {
    const userId = req.userId;
    const currentPassword = String(req.body?.currentPassword || '');
    if (!currentPassword) {
      throw new AppError('Current password required', 400, ErrorCodes.VALIDATION_ERROR);
    }

    const user = await UserRepository.findByIdWithSelect(userId, '+password +securityQuestions');
    if (!user) throw new AppError('User not found', 404, ErrorCodes.NOT_FOUND);

    const ok = await bcrypt.compare(String(currentPassword), String(user.password || ''));
    if (!ok) throw new AppError('Invalid current password', 400, ErrorCodes.INVALID_CREDENTIALS);

    user.securityQuestionsEnabled = false;
    user.securityQuestions = [];
    user.securityQuestionsUpdatedAt = new Date();
    await UserRepository.save(user, { validateBeforeSave: false });

    return res.status(200).json({
      success: true,
      message: 'Security questions disabled',
      data: { enabled: false },
    });
  } catch (error) {
    next(error);
  }
};

export const recoverySqChallenge = async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim();
    const out = await authService.createRecoverySecurityQuestionsChallenge({
      email,
      ip: req.ip || req.headers['x-forwarded-for'] || '',
      userAgent: req.get('user-agent') || '',
      correlationId: req.correlationId,
    });
    return res.status(out.statusCode).json({
      success: true,
      message: out.message,
      data: out.data,
    });
  } catch (error) {
    next(error);
  }
};

export const recoverySqResetPassword = async (req, res, next) => {
  try {
    const challengeToken = String(req.body?.challengeToken || '').trim();
    const answers = Array.isArray(req.body?.answers) ? req.body.answers : [];
    const newPassword = String(req.body?.newPassword || '');

    const out = await authService.resetPasswordWithSecurityQuestions({
      challengeToken,
      answers,
      newPassword,
      ip: req.ip || req.headers['x-forwarded-for'] || '',
      userAgent: req.get('user-agent') || '',
      correlationId: req.correlationId,
    });

    return res.status(out.statusCode).json({ success: true, message: out.message });
  } catch (error) {
    next(error);
  }
};
