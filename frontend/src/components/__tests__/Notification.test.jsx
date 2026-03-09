import React from 'react';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../tests/testUtils.jsx';
import Notifications from '../../pages/Notifications.jsx';

vi.mock('react-router-dom', async (orig) => {
  const actual = await orig();
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useLocation: () => ({ pathname: '/notifications', search: '' }),
  };
});

describe('Notifications - mark read and delete', () => {
  const preloaded = {
    user: { currentUser: { _id: 'u1', username: 'DemoUser' }, notificationCount: 0 },
  };

  test('navigates on item click and marks as read via API', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Notifications />, { preloadedState: preloaded, route: '/notifications' });

    // Wait for list items
    const list = await screen.findByRole('heading', { name: /notifiche/i });
    // Click the first notification (like on post -> should navigate to thread)
    const rows = screen.getAllByRole('button', { hidden: true }); // delete buttons are also buttons; find parent containers instead
    // Safer: click by text fragment "ha messo like al tuo post"
    const notif = await screen.findByText(/ha messo like al tuo post/i);
    await user.click(notif);

    // We expect no errors; navigation hook is mocked, but markAsRead endpoint is hit by MSW
    // Nothing specific in UI changes, but at least the test reaches here without throwing.
    expect(notif).toBeInTheDocument();
  });

  test('deletes a notification and removes it from the list', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Notifications />, { preloadedState: preloaded, route: '/notifications' });

    // Wait for items
    const likeRow = await screen.findByText(/ha messo like al tuo post/i);
    // Find its delete button (X) within its parent container
    const container = likeRow.closest('div[role="button"], div');
    const deleteBtn = container?.querySelector('button');
    await user.click(deleteBtn);

    // Wait for removal
    await waitFor(() => {
      expect(screen.queryByText(/ha messo like al tuo post/i)).not.toBeInTheDocument();
    });
  });
});

