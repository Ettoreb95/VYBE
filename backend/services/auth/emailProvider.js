import { Resend } from 'resend';
import nodemailer from 'nodemailer';
import logger from '../../utils/logger.js';

class EmailProvider {
  async send({ _to, _subject, _html, _text, _replyTo }) {
    throw new Error('Method not implemented');
  }
}

const PROVIDER_ALIASES = {
  resend: 'resend',
  smtp: 'smtp',
  brevo: 'brevo',
  'brevo-api': 'brevo',
  brevo_api: 'brevo',
};

const normalizeProvider = (value) => {
  const key = String(value || '')
    .trim()
    .toLowerCase();
  return PROVIDER_ALIASES[key] || key;
};

export const detectEmailProvider = (env = process.env) => {
  const explicit = normalizeProvider(env.EMAIL_PROVIDER);
  if (explicit) return explicit;
  if (String(env.BREVO_API_KEY || env.BREVO_SMTP_KEY || '').trim()) return 'brevo';
  if (String(env.SMTP_HOST || env.BREVO_SMTP_HOST || '').trim()) return 'smtp';
  return 'resend';
};

const parseMailbox = (value) => {
  const raw = String(value || '').trim();
  if (!raw) return { email: '', name: '' };

  const match = raw.match(/^(?:"?([^"]*)"?\s*)?<([^>]+)>$/);
  if (match) {
    return {
      name: String(match[1] || '').trim(),
      email: String(match[2] || '').trim(),
    };
  }

  return { email: raw, name: '' };
};

const toBrevoAddress = (value) => {
  const parsed = typeof value === 'string' ? parseMailbox(value) : value;
  if (!parsed?.email) return null;
  if (parsed.name) return { email: parsed.email, name: parsed.name };
  return { email: parsed.email };
};

const toBrevoRecipients = (value) => {
  const list = Array.isArray(value) ? value : [value];
  return list.map((entry) => toBrevoAddress(entry)).filter(Boolean);
};

class ResendProvider extends EmailProvider {
  constructor(env = process.env) {
    super();
    this.env = env;
    if (!this.env.RESEND_API_KEY) throw new Error('RESEND_API_KEY is not set');
    if (!this.env.EMAIL_FROM) logger.warn('[EMAIL] EMAIL_FROM not set, using fallback');
    this.resend = new Resend(this.env.RESEND_API_KEY);
  }

  async send({ to, subject, html, text, replyTo, headers }) {
    const { error } = await this.resend.emails.send({
      from: this.env.EMAIL_FROM || 'VYBE <noreply@vybe.app>',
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
  constructor(env = process.env) {
    super();
    this.env = env;
    const port = Number(this.env.SMTP_PORT || this.env.BREVO_SMTP_PORT) || 587;
    this.transporter = nodemailer.createTransport({
      host: this.env.SMTP_HOST || this.env.BREVO_SMTP_HOST,
      port,
      secure: port === 465,
      auth: {
        user: this.env.SMTP_USER || this.env.BREVO_SMTP_USER,
        pass: this.env.SMTP_PASS || this.env.BREVO_SMTP_KEY,
      },
      tls: { rejectUnauthorized: this.env.NODE_ENV === 'production' },
    });
    if (this.env.NODE_ENV !== 'production' && typeof this.transporter.verify === 'function') {
      this.transporter
        .verify()
        .then(() => logger.info('[EMAIL] SMTP verify OK'))
        .catch((err) => logger.warn('[EMAIL] SMTP verify FAILED:', err?.message || String(err)));
    }
  }

  async send({ to, subject, html, text, replyTo, headers }) {
    const explicitFrom = String(this.env.EMAIL_FROM || '').trim();
    let from = explicitFrom;
    if (!from) {
      const fallbackUser = String(this.env.SMTP_USER || this.env.BREVO_SMTP_USER || '').trim();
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

class BrevoApiProvider extends EmailProvider {
  constructor(env = process.env) {
    super();
    this.env = env;
    this.apiKey = String(this.env.BREVO_API_KEY || this.env.BREVO_SMTP_KEY || '').trim();
    this.baseUrl = String(this.env.BREVO_API_BASE_URL || 'https://api.brevo.com/v3').replace(
      /\/$/,
      '',
    );
    this.sender = toBrevoAddress(this.env.EMAIL_FROM);

    if (!this.apiKey) {
      throw new Error('BREVO_API_KEY or BREVO_SMTP_KEY is not set');
    }
    if (!this.sender?.email) {
      throw new Error('EMAIL_FROM is required for Brevo API sending');
    }
  }

  async send({ to, subject, html, text, replyTo, headers }) {
    const recipients = toBrevoRecipients(to);
    if (recipients.length === 0) {
      throw new Error('A valid recipient is required for Brevo API sending');
    }

    const payload = {
      sender: this.sender,
      to: recipients,
      subject,
      htmlContent: html,
      textContent: text,
      headers,
    };

    const resolvedReplyTo = toBrevoAddress(replyTo || this.env.EMAIL_REPLY_TO);
    if (resolvedReplyTo?.email) payload.replyTo = resolvedReplyTo;

    const response = await fetch(`${this.baseUrl}/smtp/email`, {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        'api-key': this.apiKey,
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const bodyText = await response.text();
      throw new Error(
        `Brevo API request failed (${response.status}): ${bodyText || response.statusText}`,
      );
    }

    return response.json().catch(() => null);
  }
}

export const createEmailProvider = (env = process.env) => {
  const type = detectEmailProvider(env);
  if (type === 'smtp') return new SmtpProvider(env);
  if (type === 'brevo') return new BrevoApiProvider(env);
  return new ResendProvider(env);
};

export { BrevoApiProvider, EmailProvider, ResendProvider, SmtpProvider };
