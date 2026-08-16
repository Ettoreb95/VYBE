/**
 * RESEND_API_KEY=re_xxxx
 * EMAIL_FROM="VYBE <noreply@tuodominio.com>"
 * EMAIL_PROVIDER=resend   # 'resend' | 'smtp'
 * SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS  # solo se EMAIL_PROVIDER=smtp
 */

import { Resend } from 'resend';
import nodemailer from 'nodemailer';
import { Queue } from 'bullmq';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import logger from '../../utils/logger.js';

// --- Interface/Strategy Pattern ---
class EmailProvider {
  async send({ _to, _subject, _html, _text, _replyTo }) {
    throw new Error('Method not implemented');
  }
}

class ResendProvider extends EmailProvider {
  constructor() {
    super();
    if (!process.env.RESEND_API_KEY) throw new Error('RESEND_API_KEY is not set');
    if (!process.env.EMAIL_FROM) logger.warn('[EMAIL] EMAIL_FROM not set, using fallback');
    this.resend = new Resend(process.env.RESEND_API_KEY);
  }
  async send({ to, subject, html, text, replyTo, headers }) {
    const { error } = await this.resend.emails.send({
      from: process.env.EMAIL_FROM || 'VYBE <noreply@vybe.app>',
      to,
      subject,
      html,
      text,
      replyTo,
      headers,
    });
    if (error) throw error;
  }
}

class SmtpProvider extends EmailProvider {
  constructor() {
    super();
    const port = Number(process.env.SMTP_PORT || process.env.BREVO_SMTP_PORT) || 587;
    this.transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || process.env.BREVO_SMTP_HOST,
      port,
      secure: port === 465,
      auth: {
        user: process.env.SMTP_USER || process.env.BREVO_SMTP_USER,
        pass: process.env.SMTP_PASS || process.env.BREVO_SMTP_KEY,
      },
      tls: { rejectUnauthorized: process.env.NODE_ENV === 'production' },
    });
    if (process.env.NODE_ENV !== 'production') {
      if (typeof this.transporter.verify === 'function') {
        this.transporter
          .verify()
          .then(() => logger.info('[EMAIL] SMTP verify OK'))
          .catch((err) => logger.warn('[EMAIL] SMTP verify FAILED:', err?.message || String(err)));
      }
    }
  }
  async send({ to, subject, html, text, replyTo, headers }) {
    const explicitFrom = String(process.env.EMAIL_FROM || '').trim();
    let from = explicitFrom;
    if (!from) {
      const fallbackUser = String(
        process.env.SMTP_USER || process.env.BREVO_SMTP_USER || '',
      ).trim();
      if (!fallbackUser || /@smtp-brevo\.com$/i.test(fallbackUser)) {
        throw new Error('EMAIL_FROM is required for SMTP sending');
      }
      from = `"VYBE" <${fallbackUser}>`;
    }
    await this.transporter.sendMail({
      from,
      replyTo,
      to,
      subject,
      text,
      html,
      headers,
    });
  }
}

const getProvider = () => {
  const type =
    process.env.EMAIL_PROVIDER ||
    (process.env.SMTP_HOST || process.env.BREVO_SMTP_HOST ? 'smtp' : 'resend');
  if (type === 'smtp') return new SmtpProvider();
  return new ResendProvider();
};

// --- BullMQ Queue Setup ---
const redisDisabled =
  process.env.NODE_ENV === 'test' || String(process.env.REDIS_DISABLED).toLowerCase() === 'true';
const emailQueueEnabled = String(process.env.EMAIL_QUEUE_ENABLED).toLowerCase() === 'true';
const useTls = String(process.env.REDIS_TLS || '').toLowerCase() === 'true';
const redisPassword = process.env.REDIS_PASSWORD || undefined;

const emailQueue =
  redisDisabled || !emailQueueEnabled
    ? null
    : new Queue('emailQueue', {
        connection: {
          host: process.env.REDIS_HOST || 'localhost',
          port: parseInt(process.env.REDIS_PORT || '6379', 10),
          password: redisPassword,
          tls: useTls ? {} : undefined,
          lazyConnect: true,
          enableOfflineQueue: false,
        },
        defaultJobOptions: {
          attempts: 3,
          backoff: { type: 'exponential', delay: 1000 },
          removeOnComplete: true,
        },
      });

async function enqueueOrSend(jobName, mailData) {
  if (!emailQueue) {
    await getProvider().send(mailData);
    return;
  }
  try {
    await emailQueue.add(jobName, mailData);
  } catch (err) {
    logger.warn('[EMAIL] Queue non disponibile, fallback a invio diretto:', err.message);
    await getProvider().send(mailData);
  }
}

// --- Email Templates ---
const getBaseTemplate = (content) => `
  <div style="font-family: 'Inter', -apple-system, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #1f2937;">
    <div style="text-align: center; margin-bottom: 30px;">
      <h1 style="color: #6366f1; margin: 0; font-size: 28px; font-weight: 800; letter-spacing: -0.025em;">VYBE</h1>
    </div>
    <div style="background-color: #ffffff; border-radius: 12px; padding: 32px; border: 1px solid #e5e7eb; box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.1);">
      ${content}
    </div>
    <div style="text-align: center; margin-top: 32px; color: #6b7280; font-size: 14px;">
      <p style="margin-bottom: 8px;">&copy; ${new Date().getFullYear()} VYBE. Tutti i diritti riservati.</p>
      <p>Non hai creato un account? Ignora questa email.</p>
    </div>
  </div>
`;

async function loadEmailConfirmationTemplate({ userName, confirmationUrl }) {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    path.resolve(here, '../../templates/email_confirmation_button.html'),
    path.resolve(here, '../../templates/email-confirmation-button.html'),
    path.resolve(here, '../../templates/email/confirmation_button.html'),
  ];

  for (const p of candidates) {
    try {
      const raw = await readFile(p, 'utf8');
      return raw
        .replaceAll('{{ confirmation_url }}', confirmationUrl)
        .replaceAll('{{ user_name }}', userName);
    } catch {
      void 0;
    }
  }

  return getBaseTemplate(`
    <h2 style="font-size: 20px; font-weight: 700; color: #111827; margin-bottom: 16px;">Conferma la tua iscrizione</h2>
    <p style="font-size: 16px; line-height: 24px; color: #4b5563; margin-bottom: 24px;">
      Ciao <strong>${userName}</strong>, clicca sul pulsante qui sotto per confermare la tua iscrizione a VYBE.
    </p>
    <div style="text-align: center; margin-bottom: 24px;">
      <a href="${confirmationUrl}" style="display: inline-block; background-color: #6366f1; color: #ffffff; padding: 14px 28px; border-radius: 10px; font-weight: 700; text-decoration: none; font-size: 16px;">Conferma iscrizione</a>
    </div>
    <p style="font-size: 14px; line-height: 20px; color: #6b7280; margin-bottom: 8px;">
      Se il pulsante non funziona, apri questo link:
    </p>
    <p style="font-size: 14px; line-height: 20px; word-break: break-all; color: #6366f1; margin-top: 0; margin-bottom: 24px;">
      <a href="${confirmationUrl}" style="color: #6366f1; text-decoration: underline;">${confirmationUrl}</a>
    </p>
    <p style="font-size: 14px; color: #6b7280;">Il link è valido per 24 ore.</p>
  `);
}

async function loadResetPasswordTemplate({ userName, resetUrl, expiryMinutes }) {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    path.resolve(here, '../../templates/email/reset_password.html'),
    path.resolve(here, '../../templates/email/reset-password.html'),
  ];

  for (const p of candidates) {
    try {
      const raw = await readFile(p, 'utf8');
      return raw
        .replaceAll('{{ reset_url }}', resetUrl)
        .replaceAll('{{ user_name }}', userName)
        .replaceAll('{{ expiry_minutes }}', String(expiryMinutes));
    } catch {
      void 0;
    }
  }

  return getBaseTemplate(`
    <h2 style="font-size: 20px; font-weight: 700; color: #111827; margin-bottom: 16px;">Reimposta la tua password</h2>
    <p style="font-size: 16px; line-height: 24px; color: #4b5563; margin-bottom: 24px;">
      Ciao <strong>${userName}</strong>, hai richiesto il reset della password. Il link scade tra <strong>${expiryMinutes} minuti</strong>.
    </p>
    <div style="text-align: center; margin-bottom: 24px;">
      <a href="${resetUrl}" style="display: inline-block; background-color: #6366f1; color: #ffffff; padding: 14px 28px; border-radius: 10px; font-weight: 700; text-decoration: none; font-size: 16px;">Reimposta password</a>
    </div>
    <p style="font-size: 14px; line-height: 20px; color: #6b7280; margin-bottom: 8px;">
      Se il pulsante non funziona, apri questo link:
    </p>
    <p style="font-size: 14px; line-height: 20px; word-break: break-all; color: #6366f1; margin-top: 0; margin-bottom: 24px;">
      <a href="${resetUrl}" style="color: #6366f1; text-decoration: underline;">${resetUrl}</a>
    </p>
    <div style="background-color: #fff7ed; border: 1px solid #fed7aa; border-radius: 10px; padding: 14px; color: #9a3412; font-size: 14px;">
      Se non hai richiesto il reset, ignora questa email e valuta di cambiare subito password.
    </div>
  `);
}

async function loadPasswordChangedNotifyTemplate({ userName, changedAt, ipAddress, lockUrl }) {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [path.resolve(here, '../../templates/email/password_changed_notify.html')];

  for (const p of candidates) {
    try {
      const raw = await readFile(p, 'utf8');
      return raw
        .replaceAll('{{ user_name }}', userName)
        .replaceAll('{{ changed_at }}', changedAt)
        .replaceAll('{{ ip_address }}', ipAddress)
        .replaceAll('{{ lock_url }}', lockUrl);
    } catch {
      void 0;
    }
  }

  return getBaseTemplate(`
    <h2 style="font-size: 20px; font-weight: 700; color: #111827; margin-bottom: 16px;">La tua password VYBE è stata modificata</h2>
    <p style="font-size: 16px; line-height: 24px; color: #4b5563; margin-bottom: 16px;">
      Ciao <strong>${userName}</strong>, abbiamo aggiornato la password del tuo account.
    </p>
    <div style="background-color: #f9fafb; border: 1px solid #e5e7eb; border-radius: 10px; padding: 14px; font-size: 14px; color: #374151; margin-bottom: 24px;">
      <div><strong>Data/ora:</strong> ${changedAt}</div>
      <div style="margin-top: 6px;"><strong>IP:</strong> ${ipAddress}</div>
    </div>
    <div style="text-align: center; margin-bottom: 24px;">
      <a href="${lockUrl}" style="display: inline-block; background-color: #ef4444; color: #ffffff; padding: 14px 28px; border-radius: 10px; font-weight: 700; text-decoration: none; font-size: 16px;">Non ero io → Blocca account</a>
    </div>
  `);
}

async function loadOtp2faTemplate({ userName, otpCode, expiryMinutes }) {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [path.resolve(here, '../../templates/email/otp_2fa.html')];

  for (const p of candidates) {
    try {
      const raw = await readFile(p, 'utf8');
      return raw
        .replaceAll('{{ otp_code }}', otpCode)
        .replaceAll('{{ user_name }}', userName)
        .replaceAll('{{ expiry_minutes }}', String(expiryMinutes));
    } catch {
      void 0;
    }
  }

  return getBaseTemplate(`
    <h2 style="font-size: 20px; font-weight: 700; color: #111827; margin-bottom: 16px;">Codice di accesso</h2>
    <p style="font-size: 16px; line-height: 24px; color: #4b5563; margin-bottom: 18px;">
      Ciao <strong>${userName}</strong>, il tuo codice è valido per <strong>${expiryMinutes} minuti</strong>.
    </p>
    <div style="text-align:center; margin: 18px 0 24px;">
      <span style="display:inline-block; font-family: monospace; font-size: 32px; font-weight: 800; letter-spacing: 10px; background:#f7f6f2; border:2px solid #d4d1ca; border-radius:8px; padding: 10px 14px;">${otpCode}</span>
    </div>
    <p style="font-size: 14px; color: #6b7280;">Non condividerlo con nessuno.</p>
  `);
}

// --- Public Functions ---
export async function sendConfirmationEmail(toEmail, userName, confirmationUrl) {
  const html = await loadEmailConfirmationTemplate({ userName, confirmationUrl });
  const mailData = {
    to: toEmail,
    subject: 'Conferma la tua iscrizione — VYBE',
    text: `Conferma la tua iscrizione VYBE: ${confirmationUrl}`,
    html,
    replyTo: process.env.EMAIL_REPLY_TO || undefined,
  };
  try {
    await enqueueOrSend('sendConfirmation', mailData);
  } catch (err) {
    logger.warn('[EMAIL] sendConfirmationEmail fallita (silente):', err.message);
  }
}

export async function sendVerificationEmail(toEmail, otp) {
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
  const verifyUrl = `${frontendUrl}/verify-email?email=${encodeURIComponent(
    toEmail,
  )}&otp=${encodeURIComponent(otp)}`;
  const html = getBaseTemplate(`
    <h2 style="font-size: 20px; font-weight: 600; color: #111827; margin-bottom: 16px;">Verifica il tuo account</h2>
    <p style="font-size: 16px; line-height: 24px; color: #4b5563; margin-bottom: 24px;">
      Grazie per esserti registrato su VYBE! Usa il codice qui sotto per completare la verifica del tuo account:
    </p>
    <div style="background-color: #f5f3ff; border: 1px solid #ddd6fe; border-radius: 8px; padding: 20px; text-align: center; margin-bottom: 24px;">
      <span style="font-family: monospace; font-size: 32px; font-weight: 700; letter-spacing: 12px; color: #6366f1;">${otp}</span>
    </div>
    <div style="text-align: center; margin-bottom: 24px;">
      <a href="${verifyUrl}" style="display: inline-block; background-color: #6366f1; color: #ffffff; padding: 14px 28px; border-radius: 10px; font-weight: 700; text-decoration: none; font-size: 16px;">Conferma iscrizione</a>
    </div>
    <p style="font-size: 14px; line-height: 20px; color: #6b7280; margin-bottom: 8px;">
      Se il pulsante non funziona, apri questo link:
    </p>
    <p style="font-size: 14px; line-height: 20px; word-break: break-all; color: #6366f1; margin-top: 0; margin-bottom: 24px;">
      <a href="${verifyUrl}" style="color: #6366f1; text-decoration: underline;">${verifyUrl}</a>
    </p>
    <p style="font-size: 14px; color: #6b7280;">
      Questo codice è valido per 24 ore. Per la tua sicurezza, non condividerlo con nessuno.
    </p>
  `);

  const mailData = {
    to: toEmail,
    subject: 'Verifica il tuo account — VYBE',
    text: `Conferma la tua iscrizione VYBE: ${verifyUrl}\n\nCodice OTP: ${otp}`,
    html,
    replyTo: process.env.EMAIL_REPLY_TO || undefined,
  };

  try {
    await enqueueOrSend('sendVerification', mailData);
  } catch (err) {
    logger.warn('[EMAIL] sendVerificationEmail fallita (silente):', err.message);
  }
}

export async function sendPasswordResetEmail(toEmail, resetToken) {
  const expiryMinutes = Number(process.env.RESET_TOKEN_EXPIRY_MINUTES) || 30;
  const backendBase = (
    process.env.BACKEND_URL ||
    process.env.CONFIRMATION_BASE_URL ||
    process.env.API_BASE_URL ||
    'http://localhost:5001'
  ).replace(/\/$/, '');
  const resetUrl = `${backendBase}/reset-password?token=${encodeURIComponent(resetToken)}`;
  const html = await loadResetPasswordTemplate({
    userName: 'utente',
    resetUrl,
    expiryMinutes,
  });
  const mailData = {
    to: toEmail,
    subject: 'Reimposta la tua password — VYBE',
    text: `Reimposta la tua password VYBE a questo link: ${resetUrl}`,
    html,
    replyTo: process.env.EMAIL_REPLY_TO || undefined,
  };
  try {
    await enqueueOrSend('sendPasswordReset', mailData);
  } catch (_err) {
    throw new Error('Email could not be sent', { cause: _err });
  }
}

export async function sendPasswordReset(toEmail, userName, resetUrl, expiryMinutes = 30) {
  const html = await loadResetPasswordTemplate({ userName, resetUrl, expiryMinutes });
  const mailData = {
    to: toEmail,
    subject: 'Reimposta la tua password — VYBE',
    text: `Reimposta la tua password VYBE a questo link: ${resetUrl}`,
    html,
    replyTo: process.env.EMAIL_REPLY_TO || undefined,
  };
  try {
    await enqueueOrSend('sendPasswordReset', mailData);
  } catch (err) {
    logger.warn('[EMAIL] sendPasswordReset fallita (silente):', err.message);
  }
}

export async function sendPasswordChangedNotify(
  toEmail,
  userName,
  { changedAt, ipAddress, lockUrl },
) {
  const html = await loadPasswordChangedNotifyTemplate({ userName, changedAt, ipAddress, lockUrl });
  const mailData = {
    to: toEmail,
    subject: 'La tua password VYBE è stata modificata',
    text: `La tua password VYBE è stata modificata.\nData/ora: ${changedAt}\nIP: ${ipAddress}\nSe non eri tu: ${lockUrl}`,
    html,
  };
  try {
    await enqueueOrSend('passwordChangedNotify', mailData);
  } catch (err) {
    logger.warn('[EMAIL] sendPasswordChangedNotify fallita (silente):', err.message);
  }
}

export async function sendOtp(toEmail, userName, otpCode) {
  const expiryMinutes = 10;
  const html = await loadOtp2faTemplate({ userName, otpCode, expiryMinutes });
  const mailData = {
    to: toEmail,
    subject: 'Codice di verifica — VYBE',
    text: `Il tuo codice VYBE è: ${otpCode} (valido ${expiryMinutes} minuti)`,
    html,
    replyTo: process.env.EMAIL_REPLY_TO || undefined,
    headers: { 'X-Priority': '1' },
  };
  try {
    await enqueueOrSend('sendOtp2fa', mailData);
  } catch (err) {
    logger.warn('[EMAIL] sendOtp fallita (silente):', err.message);
  }
}

export async function handleEmailWebhook(event) {
  const { type, data } = event;
  switch (type) {
    case 'email.delivered':
      logger.info(`[EMAIL] Webhook: Email consegnata a ${data.to}`);
      break;
    case 'email.bounced':
      logger.warn(
        `[EMAIL] Webhook: Email rimbalzata (bounce) per ${data.to}. Reason: ${data.reason}`,
      );
      break;
    case 'email.complained':
      logger.warn(`[EMAIL] Webhook: Segnalazione spam ricevuta per ${data.to}`);
      break;
    default:
      logger.debug(`[EMAIL] Webhook: Evento non gestito: ${type}`);
  }
}
