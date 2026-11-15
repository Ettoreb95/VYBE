import e2eeMessageService from '../services/e2eeMessage.service.js';

export const createE2eeConversation = async (req, res, next) => {
  try {
    const result = await e2eeMessageService.createE2eeConversation({
      initiatorUserId: req.userId,
      responderUserId: req.params.userId,
      senderDeviceId: req.body?.senderDeviceId,
    });
    return res.status(result.statusCode).json({
      success: true,
      message: result.message,
      data: result.data,
    });
  } catch (error) {
    return next(error);
  }
};

export const getE2eePrekeyBundle = async (req, res, next) => {
  try {
    const result = await e2eeMessageService.getE2eePrekeyBundle({
      initiatorUserId: req.userId,
      initiatorDeviceId: req.query.initiatorDeviceId,
      responderUserId: req.params.userId,
      conversationId: req.query.conversationId || null,
    });
    return res.status(result.statusCode).json({
      success: true,
      message: result.message,
      data: result.data,
    });
  } catch (error) {
    return next(error);
  }
};

export const sendE2eeMessage = async (req, res, next) => {
  try {
    const result = await e2eeMessageService.sendE2eeMessage({
      authenticatedUserId: req.userId,
      conversationId: req.params.conversationId,
      payload: req.body || {},
      io: req.app.get('io'),
    });
    return res.status(result.statusCode).json({
      success: true,
      message: result.message,
      data: result.data,
    });
  } catch (error) {
    return next(error);
  }
};

export const getE2eeMessages = async (req, res, next) => {
  try {
    const result = await e2eeMessageService.getE2eeMessages({
      authenticatedUserId: req.userId,
      conversationId: req.params.conversationId,
      cursor: req.query.cursor || null,
    });
    return res.status(result.statusCode).json({
      success: true,
      message: result.message,
      data: result.data,
    });
  } catch (error) {
    return next(error);
  }
};

export const deleteE2eeMessage = async (req, res, next) => {
  try {
    const result = await e2eeMessageService.deleteE2eeMessage({
      authenticatedUserId: req.userId,
      conversationId: req.params.conversationId,
      messageId: req.params.messageId,
    });
    return res.status(result.statusCode).json({
      success: true,
      message: result.message,
      data: result.data,
    });
  } catch (error) {
    return next(error);
  }
};
