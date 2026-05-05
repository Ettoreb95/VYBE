import { Worker } from 'bullmq';
import redisClient from '../config/redis.js';
import logger from '../utils/logger.js';
import { Resend } from 'resend';
import nodemailer from 'nodemailer';

// Duplicate provider logic for worker (or export classes from email.service.js)
// Since we want to keep email.service.js clean and avoid circular deps, we'll re-implement or share logic.
// For simplicity and to follow the 200 line limit in email.service.js, we re-instantiate here.

class ResendProvider {
  constructor() {
    this.resend = new Resend(process.env.RESEND_API_KEY);
  }
  async send({ to, subject, html, text }) {
    const { error } = await this.resend.emails.send({
      from: process.env.EMAIL_FROM || 'VYBE <noreply@vybe.app>',
      to,
      subject,
      html,
      text,
    });
    if (error) throw error;
  }
}

class SmtpProvider {
  constructor() {
    const port = Number(process.env.SMTP_PORT) || 587;
    this.transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      tls: { rejectUnauthorized: process.env.NODE_ENV === 'production' },
    });
  }
  async send({ to, subject, html, text }) {
    await this.transporter.sendMail({
      from: process.env.EMAIL_FROM || `"VYBE" <${process.env.SMTP_USER}>`,
      to,
      subject,
      text,
      html,
    });
  }
}

const getProvider = () => {
  const type = process.env.EMAIL_PROVIDER || 'resend';
  if (type === 'smtp') return new SmtpProvider();
  return new ResendProvider();
};

const provider = getProvider();

const emailWorker = new Worker(
  'emailQueue',
  async (job) => {
    const { to, subject, html, text } = job.data;
    logger.info(`[EmailWorker] Processing job ${job.id} for ${to}`);
    await provider.send({ to, subject, html, text });
  },
  {
    connection: redisClient.options || {
      host: process.env.REDIS_HOST || 'localhost',
      port: process.env.REDIS_PORT || 6379,
    },
    concurrency: 5,
  },
);

emailWorker.on('completed', (job) => {
  logger.info(`[EmailWorker] Job ${job.id} completed successfully`);
});

emailWorker.on('failed', (job, err) => {
  logger.error(`[EmailWorker] Job ${job.id} failed: ${err.message}`);
});

export default emailWorker;
