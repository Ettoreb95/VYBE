import mongoose from 'mongoose';
import Conversation from '../models/conversation.model.js';
import User from '../models/user.model.js';
import AppError from '../utils/AppError.js';
import { ErrorCodes } from '../utils/errorCodes.js';
import { decryptConversationKey, decryptField } from '../utils/crypto.js';
import { computeSharedSecretRecipient } from '../utils/x3dh.js';

export const initE2E = async (req, res, next) => {
  try {
    const conversationId = req.params.id;
    const userId = req.userId;

    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return next(new AppError('Conversazione non trovata', 404, ErrorCodes.NOT_FOUND));
    }

    const conversation = await Conversation.findById(conversationId).select(
      'participants encryptedKey keyVersion ephemeralPublicKey keyAgreementType e2eStatus',
    );

    if (
      !conversation ||
      !conversation.participants.map((id) => id.toString()).includes(userId.toString())
    ) {
      return next(new AppError('Conversazione non trovata', 404, ErrorCodes.NOT_FOUND));
    }

    if (conversation.keyAgreementType !== 'x3dh' || !conversation.ephemeralPublicKey) {
      return res.status(400).json({
        success: false,
        message: 'Key agreement non disponibile per questa conversazione',
        data: null,
        code: 'KEY_AGREEMENT_NOT_AVAILABLE',
      });
    }

    const initiatorId = conversation.participants
      .map((id) => id.toString())
      .find((id) => id !== userId.toString());

    const [recipient, initiator] = await Promise.all([
      User.findById(userId).select('publicKey +encryptedPrivateKey encryptedPrivateKey'),
      initiatorId ? User.findById(initiatorId).select('publicKey') : null,
    ]);

    const recipientPrivEnc = recipient?.encryptedPrivateKey
      ? String(recipient.encryptedPrivateKey)
      : null;
    const initiatorPub = initiator?.publicKey ? String(initiator.publicKey) : null;

    if (!recipientPrivEnc || !initiatorPub) {
      await Conversation.updateOne({ _id: conversation._id }, { $set: { e2eStatus: 'key_error' } });
      return res.status(503).json({
        success: false,
        code: 'E2E_KEY_UNAVAILABLE',
        message: 'Impossibile cifrare il messaggio. Riprova.',
        data: null,
      });
    }

    let recipientPrivBase64 = recipientPrivEnc;
    try {
      recipientPrivBase64 = decryptField(recipientPrivEnc);
    } catch {}

    const { sharedKeyHex } = computeSharedSecretRecipient({
      recipientPrivateKeyBase64: recipientPrivBase64,
      initiatorPublicKeyBase64: initiatorPub,
      ephemeralPublicKeyBase64: String(conversation.ephemeralPublicKey),
      conversationId: conversation._id.toString(),
    });

    const ck = decryptConversationKey(conversation.encryptedKey, conversation.keyVersion);
    const expectedCk = Buffer.from(sharedKeyHex, 'utf8').toString('hex');

    if (ck !== expectedCk) {
      await Conversation.updateOne({ _id: conversation._id }, { $set: { e2eStatus: 'key_error' } });
      return res.status(409).json({
        success: false,
        code: 'E2E_KEY_MISMATCH',
        message: 'Key agreement non valido',
        data: null,
      });
    }

    if (conversation.e2eStatus !== 'active') {
      await Conversation.updateOne({ _id: conversation._id }, { $set: { e2eStatus: 'active' } });
    }

    return res.status(200).json({ success: true, keyAgreementType: 'x3dh' });
  } catch (error) {
    return next(error);
  }
};
