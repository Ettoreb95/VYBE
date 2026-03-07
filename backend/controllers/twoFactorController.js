import speakeasy from 'speakeasy';
import QRCode from 'qrcode';
import User from '../models/user.model.js';
import AppError from '../utils/AppError.js';
import { ErrorCodes } from '../utils/errorCodes.js';

// 1. Genera secret e QR
export const setup2FA = async (req, res, next) => {
    try {
        const user = await User.findById(req.userId);
        if (!user) {
            return next(new AppError('User not found', 404, ErrorCodes.NOT_FOUND));
        }

        const secret = speakeasy.generateSecret({ name: `VYBE (${user.email})` });
        const qrUrl = await QRCode.toDataURL(secret.otpauth_url);

        // Salva secret temporaneo (non ancora abilitato)
        await User.findByIdAndUpdate(user._id, { twoFactorSecret: secret.base32 });

        res.json({ success: true, qrCode: qrUrl, secret: secret.base32 });
    } catch (error) {
        next(error);
    }
};

// 2. Verifica codice e attiva 2FA
export const verify2FA = async (req, res, next) => {
    try {
        const { token } = req.body;
        
        if (!token) {
            return next(new AppError('Token richiesto', 400, ErrorCodes.VALIDATION_ERROR));
        }

        const user = await User.findById(req.userId);
        
        if (!user) {
            return next(new AppError('User not found', 404, ErrorCodes.NOT_FOUND));
        }

        if (!user.twoFactorSecret) {
            return next(new AppError('2FA setup not initiated', 400, 'SETUP_REQUIRED'));
        }

        const valid = speakeasy.totp.verify({
            secret: user.twoFactorSecret,
            encoding: 'base32',
            token: token,
            window: 1 // tolleranza ±30 secondi
        });

        if (!valid) {
            return next(new AppError('Codice non valido', 400, 'INVALID_OTP'));
        }

        await User.findByIdAndUpdate(user._id, { twoFactorEnabled: true });
        res.json({ success: true, message: '2FA abilitata con successo' });
    } catch (error) {
        next(error);
    }
};

// 3. Disabilita 2FA
export const disable2FA = async (req, res, next) => {
    try {
        await User.findByIdAndUpdate(req.userId, {
            twoFactorEnabled: false,
            twoFactorSecret: null
        });
        res.json({ success: true, message: '2FA disabilitata con successo' });
    } catch (error) {
        next(error);
    }
};
