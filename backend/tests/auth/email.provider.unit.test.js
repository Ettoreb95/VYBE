import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { createEmailProvider } from '../../services/auth/emailProvider.js';

describe('emailProvider Brevo API', () => {
  beforeEach(() => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ messageId: 'brevo-message-id' }),
    });
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('usa l endpoint HTTP di Brevo quando EMAIL_PROVIDER=brevo', async () => {
    const provider = createEmailProvider({
      EMAIL_PROVIDER: 'brevo',
      BREVO_API_KEY: 'xkeysib-test-key',
      EMAIL_FROM: 'E.D.I.T.H. <edithia.bot@gmail.com>',
      EMAIL_REPLY_TO: 'edithia.bot@gmail.com',
    });

    await provider.send({
      to: 'ettorebottin5@gmail.com',
      subject: 'Conferma la tua iscrizione — VYBE',
      html: '<p>ciao</p>',
      text: 'ciao',
      headers: { 'X-Test': '1' },
    });

    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(global.fetch).toHaveBeenCalledWith(
      'https://api.brevo.com/v3/smtp/email',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          'api-key': 'xkeysib-test-key',
          'content-type': 'application/json',
        }),
      }),
    );

    const [, request] = global.fetch.mock.calls[0];
    const payload = JSON.parse(request.body);

    expect(payload).toEqual(
      expect.objectContaining({
        sender: {
          email: 'edithia.bot@gmail.com',
          name: 'E.D.I.T.H.',
        },
        to: [{ email: 'ettorebottin5@gmail.com' }],
        subject: 'Conferma la tua iscrizione — VYBE',
        htmlContent: '<p>ciao</p>',
        textContent: 'ciao',
        replyTo: { email: 'edithia.bot@gmail.com' },
        headers: { 'X-Test': '1' },
      }),
    );
  });
});
