import React from 'react';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../tests/testUtils.jsx';
import Signup from '../Signup.jsx';

describe('Signup Page - validation and submission', () => {
  const fillMinimalValidForm = async (user) => {
    await user.type(screen.getByLabelText(/username/i), 'newuser');
    await user.type(screen.getByLabelText(/email/i), 'test@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'Password1!');
    await user.type(screen.getByLabelText(/conferma password/i), 'Password1!');
    await user.type(screen.getByLabelText(/^nome$/i), 'Mario');
    await user.type(screen.getByLabelText(/^cognome$/i), 'Rossi');
    await user.type(screen.getByLabelText(/età/i), '25');
    await user.selectOptions(screen.getByLabelText(/sesso/i), 'M');
    await user.selectOptions(
      screen.getByLabelText(/paese/i),
      screen.getByLabelText(/paese/i).querySelectorAll('option')[1].value,
    );
  };

  test('shows client-side validation errors', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Signup />);

    // Submit empty to trigger required errors
    await user.click(screen.getByRole('button', { name: /registrati/i }));

    expect((await screen.findAllByText(/obbligatorio/i)).length).toBeGreaterThanOrEqual(6);

    // Email invalid
    await user.type(screen.getByLabelText(/email/i), 'invalid');
    await user.click(screen.getByRole('button', { name: /registrati/i }));
    expect(await screen.findByText(/email non valida/i)).toBeInTheDocument();

    // Password mismatch
    await user.clear(screen.getByLabelText(/^password$/i));
    await user.type(screen.getByLabelText(/^password$/i), 'Password1!');
    await user.type(screen.getByLabelText(/conferma password/i), 'Different!');
    await user.click(screen.getByRole('button', { name: /registrati/i }));
    expect(await screen.findByText(/le password non coincidono/i)).toBeInTheDocument();
  });

  test('submits successfully and logs in the user', async () => {
    const user = userEvent.setup();
    const { store } = renderWithProviders(<Signup />);

    await fillMinimalValidForm(user);
    await user.click(screen.getByRole('button', { name: /registrati/i }));

    await waitFor(() => {
      const state = store.getState();
      expect(state.user.currentUser).toBeTruthy();
      expect(state.user.currentUser.email).toBe('demo@vybe.com');
    });
  });

  test('displays field error from API (username taken)', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Signup />);

    await user.type(screen.getByLabelText(/username/i), 'taken');
    await user.type(screen.getByLabelText(/email/i), 'test@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'Password1!');
    await user.type(screen.getByLabelText(/conferma password/i), 'Password1!');
    await user.type(screen.getByLabelText(/^nome$/i), 'Mario');
    await user.type(screen.getByLabelText(/^cognome$/i), 'Rossi');
    await user.type(screen.getByLabelText(/età/i), '25');
    await user.selectOptions(screen.getByLabelText(/sesso/i), 'M');
    await user.selectOptions(
      screen.getByLabelText(/paese/i),
      screen.getByLabelText(/paese/i).querySelectorAll('option')[1].value,
    );

    await user.click(screen.getByRole('button', { name: /registrati/i }));

    expect(await screen.findByText(/username già in uso/i)).toBeInTheDocument();
  });
});
