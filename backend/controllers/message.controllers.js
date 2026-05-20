import {
  deleteMessageService,
  getConversationsService,
  getMessagesService,
  getOrCreateConversationService,
  markAsReadService,
  sendMessageService,
  uploadEncryptedMessageAttachmentService,
} from '../services/message.service.js';

export const getConversations = async (req, res) => {
  try {
    const result = await getConversationsService({ userId: req.userId });
    return res.status(result.status).json(result.body);
  } catch (_error) {
    const msg =
      process.env.NODE_ENV === 'test' && _error?.message ? _error.message : 'Errore server';
    return res.status(500).json({ success: false, message: msg, data: null });
  }
};

export const getOrCreateConversation = async (req, res) => {
  try {
    const result = await getOrCreateConversationService({
      userId: req.userId,
      otherUserIdParam: req.params.userId,
    });
    return res.status(result.status).json(result.body);
  } catch (_error) {
    const msg =
      process.env.NODE_ENV === 'test' && _error?.message ? _error.message : 'Errore server';
    return res.status(500).json({ success: false, message: msg, data: null });
  }
};

export const getMessages = async (req, res) => {
  try {
    const result = await getMessagesService({
      userId: req.userId,
      conversationId: req.params.conversationId,
      cursor: req.query.cursor,
    });
    return res.status(result.status).json(result.body);
  } catch (_error) {
    const msg =
      process.env.NODE_ENV === 'test' && _error?.message ? _error.message : 'Errore server';
    return res.status(500).json({ success: false, message: msg, data: null });
  }
};

export const sendMessage = async (req, res) => {
  try {
    const io = req.app.get('io');
    const files = (req.files && Array.isArray(req.files.files) ? req.files.files : []).concat(
      req.files && Array.isArray(req.files.file) ? req.files.file : [],
    );
    let attachments = null;
    if (req.body?.attachments) {
      if (Array.isArray(req.body.attachments)) {
        attachments = req.body.attachments;
      } else if (typeof req.body.attachments === 'string') {
        try {
          attachments = JSON.parse(req.body.attachments);
        } catch {
          attachments = null;
        }
      }
    }
    const result = await sendMessageService({
      userId: req.userId,
      conversationId: req.params.conversationId,
      text: req.body?.text,
      files,
      attachments,
      io,
    });
    return res.status(result.status).json(result.body);
  } catch (_error) {
    return res.status(500).json({ success: false, message: 'Errore server', data: null });
  }
};

export const uploadEncryptedAttachment = async (req, res) => {
  try {
    const result = await uploadEncryptedMessageAttachmentService({
      userId: req.userId,
      conversationId: req.body?.conversationId,
      file: req.file,
      attachmentId: req.body?.attachmentId,
    });
    return res.status(result.status).json(result.body);
  } catch (_error) {
    return res.status(500).json({ success: false, message: 'Errore server', data: null });
  }
};

export const deleteMessage = async (req, res) => {
  try {
    const result = await deleteMessageService({
      userId: req.userId,
      conversationId: req.params.conversationId,
      messageId: req.params.messageId,
    });
    return res.status(result.status).json(result.body);
  } catch (_error) {
    return res.status(500).json({ success: false, message: 'Errore server', data: null });
  }
};

export const markAsRead = async (req, res) => {
  try {
    const io = req.app.get('io');
    const result = await markAsReadService({
      userId: req.userId,
      conversationId: req.params.conversationId,
      io,
    });
    return res.status(result.status).json(result.body);
  } catch (_error) {
    return res.status(500).json({ success: false, message: 'Errore server', data: null });
  }
};
