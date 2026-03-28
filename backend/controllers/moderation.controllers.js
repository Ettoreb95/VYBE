import AppError from '../utils/AppError.js';
import { ErrorCodes } from '../utils/errorCodes.js';
import Report from '../models/report.model.js';
import OffensiveTerm from '../models/offensiveTerm.model.js';
import Post from '../models/post.model.js';
import Comment from '../models/comment.model.js';
import SanctionLog from '../models/sanctionLog.model.js';
import {
  reportTerm as reportOffensive,
  markFalsePositive as markFP,
} from '../services/contentModerator.js';

const parseLang = (header) => {
  if (!header) return 'auto';
  const code = header.split(',')[0]?.split('-')[0];
  return code || 'auto';
};

export const submitReport = async (req, res, next) => {
  try {
    const userId = req.userId;
    const { postId, commentId, term, reason } = req.body || {};
    if (!postId && !commentId) {
      return next(new AppError('postId o commentId richiesto', 400, ErrorCodes.VALIDATION_ERROR));
    }
    const recent = await Report.countDocuments({
      reporter: userId,
      createdAt: { $gte: new Date(Date.now() - 60 * 60 * 1000) },
    });
    if (recent >= 10) {
      return next(
        new AppError('Troppe segnalazioni. Riprova più tardi.', 429, ErrorCodes.VALIDATION_ERROR),
      );
    }
    const targetType = postId ? 'post' : 'comment';
    const targetId = postId || commentId;
    const lang = parseLang(req.headers['accept-language']);
    try {
      await Report.create({
        reporter: userId,
        targetType,
        targetId,
        reason: reason || (term ? 'offensive_term' : 'other'),
        description: term ? `Term reported: ${term}` : null,
        term: term || null,
        language: lang !== 'auto' ? lang : null,
      });
    } catch (e) {
      if (e && e.code === 11000) {
        return res.status(200).json({ success: true, message: 'Segnalazione già presente' });
      }
      throw e;
    }
    // Telemetria sanzioni: registra un warning sul target author
    try {
      let targetAuthor = null;
      let topic = null;
      if (targetType === 'post') {
        const p = await Post.findById(targetId).select('author topic').lean();
        targetAuthor = p?.author || null;
        topic = p?.topic || null;
      } else if (targetType === 'comment') {
        const c = await Comment.findById(targetId).select('author post').lean();
        if (c?.post) {
          const p = await Post.findById(c.post).select('topic author').lean();
          targetAuthor = c?.author || p?.author || null;
          topic = p?.topic || null;
        } else {
          targetAuthor = c?.author || null;
        }
      }
      if (targetAuthor) {
        await SanctionLog.create({
          user: targetAuthor,
          issuedBy: userId,
          type: 'warning',
          reason: 'report_received',
          topic,
          relatedPost: targetType === 'post' ? targetId : null,
          isAppealed: false,
        });
      }
    } catch (_) {}
    if (term) {
      await reportOffensive(term, lang, userId);
    }
    res.status(201).json({ success: true, message: 'Segnalazione inviata' });
  } catch (error) {
    next(error);
  }
};

export const submitFalsePositive = async (req, res, next) => {
  try {
    const { term, postId } = req.body || {};
    if (!term) {
      return next(new AppError('term richiesto', 400, ErrorCodes.VALIDATION_ERROR));
    }
    const updated = await markFP(term);
    res.status(200).json({
      success: true,
      message: 'Falso positivo registrato',
      data: {
        term: updated?.term || term,
        isActive: updated?.isActive ?? true,
        falsePositiveCount: updated?.falsePositiveCount ?? 0,
        postId: postId || null,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getPendingTerms = async (req, res, next) => {
  try {
    const terms = await OffensiveTerm.find({
      category: 'pending_review',
      reportCount: { $gte: 3 },
    })
      .sort({ reportCount: -1 })
      .lean();
    res.status(200).json({ success: true, message: 'OK', data: { terms } });
  } catch (error) {
    next(error);
  }
};

export const updateTerm = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { isActive, severity, category } = req.body || {};
    const update = {};
    if (typeof isActive === 'boolean') update.isActive = isActive;
    if (typeof severity === 'number') {
      if (severity < 1 || severity > 10) {
        return next(new AppError('severity fuori range', 400, ErrorCodes.VALIDATION_ERROR));
      }
      update.severity = severity;
    }
    if (category) update.category = category;
    const term = await OffensiveTerm.findByIdAndUpdate(id, update, { new: true });
    if (!term) {
      return next(new AppError('Termine non trovato', 404, ErrorCodes.NOT_FOUND));
    }
    res.status(200).json({ success: true, message: 'Termine aggiornato', data: { term } });
  } catch (error) {
    next(error);
  }
};
