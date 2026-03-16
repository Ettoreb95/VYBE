import React from 'react';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../tests/testUtils.jsx';
import Messages from '../Messages.jsx';

describe('Messages Page - conversation list and send message', () => {
  const preloaded = {
    user: { currentUser: { _id: 'u1', username: 'DemoUser', email: 'demo@vybe.com' } },
  };

  test('loads conversation list via API and opens conversation', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Messages />, { preloadedState: preloaded, route: '/messages' });

    // Wait for conversation item
    const item = await screen.findByText('Mario Rossi');
    expect(item).toBeInTheDocument();

    // Open conversation
    await user.click(item);

    // Input area appears
    expect(await screen.findByPlaceholderText(/scrivi un messaggio/i)).toBeInTheDocument();
  });

  test('sends a text message and shows it in the chat', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Messages />, { preloadedState: preloaded, route: '/messages' });

    // Open the conversation
    const item = await screen.findByText('Mario Rossi');
    await user.click(item);

    const input = await screen.findByPlaceholderText(/scrivi un messaggio/i);
    await user.type(input, 'Ciao MSW!');

    const sendBtn = input.closest('form')?.querySelector('button[type="submit"]');
    expect(sendBtn).toBeTruthy();
    await user.click(sendBtn);

    await waitFor(() => {
      expect(screen.getAllByText('Ciao MSW!').length).toBeGreaterThan(0);
    });
  });
});
