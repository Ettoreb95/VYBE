import https from 'https';

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const CHAT_ID = process.env.TELEGRAM_CHAT_ID;

async function sendTelegramMessage(message) {
  if (!BOT_TOKEN || !CHAT_ID) return;
  const text = encodeURIComponent(message);
  return new Promise((resolve) => {
    https
      .get(
        `https://api.telegram.org/bot${BOT_TOKEN}/sendMessage?chat_id=${CHAT_ID}&text=${text}&parse_mode=Markdown`,
        (res) => {
          // consume data to free memory and end the socket
          if (res && typeof res.resume === 'function') res.resume();
          resolve();
        },
      )
      .on('error', () => resolve());
  });
}

export async function alertCritical(title, details, correlationId = '') {
  const msg = `🚨 *VYBE CRITICAL*\n\n*${title}*\n${details}\n\nCorrelationId: \`${correlationId}\`\nEnv: ${process.env.NODE_ENV}\nTime: ${new Date().toISOString()}`;
  await sendTelegramMessage(msg);
}

export async function alertWarning(title, details) {
  const msg = `⚠️ *VYBE WARNING*\n\n*${title}*\n${details}\nTime: ${new Date().toISOString()}`;
  await sendTelegramMessage(msg);
}

export async function alertDeploySuccess(version) {
  const msg = `✅ *VYBE DEPLOYED*\n\nVersion: ${version}\nEnv: ${process.env.NODE_ENV}\nTime: ${new Date().toISOString()}`;
  await sendTelegramMessage(msg);
}

export { sendTelegramMessage };
