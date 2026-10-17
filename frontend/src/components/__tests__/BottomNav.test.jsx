import React from 'react';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../tests/testUtils.jsx';
import BottomNav from '../Layout/BottomNav.jsx';

describe('BottomNav - logout', () => {
  const preloaded = {
    user: {
      currentUser: { _id: 'u1', username: 'TestUser' },
      isInitialized: true,
    },
  };

  test('mostra il pulsante di logout solo sulla voce Profilo', async () => {
    renderWithProviders(<BottomNav />, { preloadedState: preloaded, route: '/' });

    const logoutButtons = await screen.findAllByTestId('bottom-nav-logout');
    expect(logoutButtons).toHaveLength(1);
  });

  test('al click fa logout e azzera l’utente corrente', async () => {
    const user = userEvent.setup();
    const { store } = renderWithProviders(<BottomNav />, {
      preloadedState: preloaded,
      route: '/',
    });

    const logoutBtn = await screen.findByTestId('bottom-nav-logout');
    await user.click(logoutBtn);

    await waitFor(() => {
      expect(store.getState().user.currentUser).toBeNull();
    });
  });
});
