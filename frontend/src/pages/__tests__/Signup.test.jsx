import React from 'react';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { renderWithProviders } from '../../../tests/testUtils.jsx';
import * as authApi from '../../api/authApi';
import * as userApi from '../../api/userApi';
import Signup from '../Signup.jsx';

vi.mock('../../api/authApi', () => ({
  signup: vi.fn(),
}));

vi.mock('../../api/userApi', () => ({
  checkUsernameAvailability: vi.fn(),
}));

describe('Signup Page - validation and submission', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    userApi.checkUsernameAvailability.mockResolvedValue({ available: true });
  });

  const fillMinimalValidForm = async (user) => {
    await user.type(await screen.findByLabelText(/username/i), 'newuser');
    await user.type(await screen.findByLabelText(/email/i), 'test@example.com');
    await user.type(await screen.findByLabelText(/^password$/i), 'Password1!');
    await user.type(
      await screen.findByLabelText(/confirm password|conferma password/i),
      'Password1!',
    );
    await user.type(await screen.findByLabelText(/^nome$/i), 'Mario');
    await user.type(await screen.findByLabelText(/^cognome$/i), 'Rossi');
    await user.type(await screen.findByLabelText(/data di nascita/i), '01/01/1990');
    await user.selectOptions(await screen.findByLabelText(/sesso/i), 'M');
    const countrySelect = await screen.findByLabelText(/paese|nazione/i);
    await user.selectOptions(countrySelect, countrySelect.querySelectorAll('option')[1].value);
  };

  test('shows client-side validation errors', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Signup />);

    // Submit empty to trigger required errors
    await user.click(screen.getByRole('button', { name: /registrati/i }));

    expect((await screen.findAllByText(/obbligatorio/i)).length).toBeGreaterThanOrEqual(6);

    // Email invalid
    await user.type(await screen.findByLabelText(/email/i), 'invalid');
    await user.click(screen.getByRole('button', { name: /registrati/i }));
    expect(await screen.findByText(/email non valida/i)).toBeInTheDocument();

    // Password mismatch
    await user.clear(await screen.findByLabelText(/^password$/i));
    await user.type(await screen.findByLabelText(/^password$/i), 'Password1!');
    await user.type(
      await screen.findByLabelText(/confirm password|conferma password/i),
      'Different!',
    );
    await user.click(screen.getByRole('button', { name: /registrati/i }));
    expect(await screen.findByText(/le password non coincidono/i)).toBeInTheDocument();
  }, 15000);

  test('submits successfully and calls signup with computed age', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Signup />);

    authApi.signup.mockResolvedValueOnce({ success: true });

    await fillMinimalValidForm(user);
    await user.click(screen.getByRole('button', { name: /registrati/i }));

    await waitFor(
      () => {
        expect(authApi.signup).toHaveBeenCalledTimes(1);
      },
      { timeout: 12000 },
    );

    const payload = authApi.signup.mock.calls[0][0];
    expect(payload).toMatchObject({
      name: 'Mario',
      surname: 'Rossi',
      country: expect.any(String),
      sex: 'M',
      username: 'newuser',
      email: 'test@example.com',
    });
    expect(typeof payload.age).toBe('number');
    expect(payload.age).toBeGreaterThanOrEqual(18);
    // Campi anti-bot trasmessi al backend.
    expect(payload.hp).toBe('');
    expect(typeof payload.formStartedAt).toBe('number');
  }, 15000);

  test('invia il valore honeypot quando un bot compila il campo nascosto', async () => {
    const user = userEvent.setup();
    const { container } = renderWithProviders(<Signup />);

    authApi.signup.mockResolvedValueOnce({ success: true });

    const honeypot = container.querySelector('input[name="website"]');
    expect(honeypot).not.toBeNull();
    fireEvent.change(honeypot, { target: { value: 'http://spam.example' } });

    await fillMinimalValidForm(user);
    await user.click(screen.getByRole('button', { name: /registrati/i }));

    await waitFor(
      () => {
        expect(authApi.signup).toHaveBeenCalledTimes(1);
      },
      { timeout: 12000 },
    );

    expect(authApi.signup.mock.calls[0][0].hp).toBe('http://spam.example');
  }, 15000);

  test('displays field error from API (username taken)', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Signup />);

    authApi.signup.mockRejectedValueOnce({
      response: { data: { field: 'username', message: 'Username già in uso' } },
    });

    await user.type(await screen.findByLabelText(/username/i), 'taken');
    await user.type(await screen.findByLabelText(/email/i), 'test@example.com');
    await user.type(await screen.findByLabelText(/^password$/i), 'Password1!');
    await user.type(
      await screen.findByLabelText(/confirm password|conferma password/i),
      'Password1!',
    );
    await user.type(await screen.findByLabelText(/^nome$/i), 'Mario');
    await user.type(await screen.findByLabelText(/^cognome$/i), 'Rossi');
    await user.type(await screen.findByLabelText(/data di nascita/i), '01/01/1990');
    await user.selectOptions(await screen.findByLabelText(/sesso/i), 'M');
    const countrySelect = await screen.findByLabelText(/paese|nazione/i);
    await user.selectOptions(countrySelect, countrySelect.querySelectorAll('option')[1].value);

    await user.click(screen.getByRole('button', { name: /registrati/i }));

    expect(
      await screen.findByText(/username già in uso/i, undefined, { timeout: 12000 }),
    ).toBeInTheDocument();
  }, 15000);
});
