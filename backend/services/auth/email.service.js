/**
 * email.service.js — SMTP wrapper riutilizzabile.
 * Responsabilità: costruire e inviare email transazionali (reset, verifica).
 * Nessuna logica di business: solo template + sendMail.
 * ≤ 100 righe.
 */
import nodemailer from 'nodemailer';
import AppError from '../../utils/AppError.js';
import { ErrorCodes } from '../../utils/errorCodes.js';
import logger from '../../utils/logger.js';

function createTransporter() {
  const port = Number(process.env.SMTP_PORT) || 587;
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    tls: {
      rejectUnauthorized: process.env.NODE_ENV === 'production',
    },
  });
}

/**
 * Invia email di reset password con link.
 * @param {string} toEmail - indirizzo destinatario (già decifrato)
 * @param {string} resetToken - token raw (non hashato)
 */
export async function sendPasswordResetEmail(toEmail, resetToken) {
  const resetUrl = `${process.env.FRONTEND_URL}/reset-password?token=${resetToken}`;
  const transporter = createTransporter();
  try {
    await transporter.sendMail({
      from: `"VYBE Support" <${process.env.SMTP_USER}>`,
      to: toEmail,
      subject: 'Reimposta la tua password — VYBE',
      text: `Hai richiesto il reset della password. Vai a questo link:\n\n${resetUrl}\n\nSe non hai richiesto il reset, ignora questa email.`,
      html: `
        <div style="font-family:sans-serif;max-width:600px;margin:0 auto">
          <h2>Reimposta la tua password</h2>
          <p>Hai richiesto il reset della password per il tuo account VYBE.</p>
          <p>Clicca il bottone qui sotto. Il link è valido per <strong>1 ora</strong>.</p>
          <a href="${resetUrl}" style="display:inline-block;padding:12px 24px;background:#6366f1;color:#fff;text-decoration:none;border-radius:6px;font-weight:bold">Reimposta Password</a>
          <p style="margin-top:24px;font-size:12px;color:#6b7280">Se non hai richiesto il reset, ignora questa email.</p>
        </div>`,
    });
  } catch (err) {
    logger.error('[EMAIL] sendPasswordResetEmail fallita:', err.message);
    throw new AppError('Email could not be sent', 500, ErrorCodes.INTERNAL_ERROR);
  }
}

/**
 * Invia email di verifica account con OTP.
 * @param {string} toEmail
 * @param {string} otp - OTP in chiaro
 */
export async function sendVerificationEmail(toEmail, otp) {
  const transporter = createTransporter();
  try {
    await transporter.sendMail({
      from: `"VYBE" <${process.env.SMTP_USER}>`,
      to: toEmail,
      subject: 'Verifica il tuo account VYBE',
      text: `Il tuo codice di verifica è: ${otp}\n\nValido per 24 ore.`,
      html: `
        <div style="font-family:sans-serif;max-width:600px;margin:0 auto">
          <h2>Verifica il tuo account</h2>
          <p>Inserisci questo codice nell'app per verificare il tuo account:</p>
          <div style="font-size:32px;font-weight:bold;letter-spacing:8px;margin:24px 0;color:#6366f1">${otp}</div>
          <p style="font-size:12px;color:#6b7280">Il codice scade tra 24 ore. Se non hai creato un account VYBE, ignora questa email.</p>
        </div>`,
    });
  } catch (err) {
    logger.error('[EMAIL] sendVerificationEmail fallita:', err.message);
    // Non blocca il signup — solo log
  }
}
