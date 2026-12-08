import { configureStore } from '@reduxjs/toolkit';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import notificationsReducer, {
  addNotification,
  clearNotifications,
  fetchNotifications,
  fetchUnreadCount,
  markAllRead,
  markAsRead,
  selectNotifications,
  selectNotificationsError,
  selectNotificationsLoading,
  selectUnreadCount,
} from './notificationsSlice';
import * as notificationsApi from '../api/notificationsApi';

vi.mock('../api/notificationsApi');

function createStore() {
  return configureStore({
    reducer: {
      notifications: notificationsReducer,
    },
  });
}

describe('notificationsSlice', () => {
  let store;

  beforeEach(() => {
    store = createStore();
    vi.clearAllMocks();
  });

  it('normalizes fetched notifications and derives unread count from unread items', async () => {
    notificationsApi.getNotifications.mockResolvedValue({
      data: {
        notifications: [
          { _id: 'n1', read: false, text: 'New reply' },
          { _id: 'n2', read: true, text: 'Mention' },
          { _id: 'n3', read: false, text: 'Follow' },
        ],
      },
    });

    const result = await store.dispatch(fetchNotifications());
    const state = store.getState();

    expect(result.type).toBe('notifications/fetchNotifications/fulfilled');
    expect(selectNotifications(state)).toEqual([
      { _id: 'n1', read: false, text: 'New reply' },
      { _id: 'n2', read: true, text: 'Mention' },
      { _id: 'n3', read: false, text: 'Follow' },
    ]);
    expect(selectUnreadCount(state)).toBe(2);
    expect(selectNotificationsLoading(state)).toBe(false);
    expect(selectNotificationsError(state)).toBeNull();
  });

  it('falls back to zero unread count and exposes a rejection message when APIs fail', async () => {
    notificationsApi.getUnreadCount.mockResolvedValue({ data: {} });
    notificationsApi.getNotifications.mockRejectedValue({
      response: {
        data: {
          message: 'Temporarily unavailable',
        },
      },
    });

    const unreadResult = await store.dispatch(fetchUnreadCount());
    const rejectedResult = await store.dispatch(fetchNotifications());
    const state = store.getState();

    expect(unreadResult.type).toBe('notifications/fetchUnreadCount/fulfilled');
    expect(selectUnreadCount(state)).toBe(0);
    expect(rejectedResult.type).toBe('notifications/fetchNotifications/rejected');
    expect(selectNotificationsError(state)).toBe('Temporarily unavailable');
    expect(selectNotificationsLoading(state)).toBe(false);
  });

  it('marks one unread notification as read only once and keeps count stable afterwards', async () => {
    store.dispatch(
      addNotification({
        _id: 'n1',
        read: false,
        text: 'Comment',
      }),
    );

    const firstResult = await store.dispatch(markAsRead.fulfilled('n1', 'req-1', 'n1'));
    const stateAfterFirst = store.getState();

    expect(firstResult.type).toBe('notifications/markAsRead/fulfilled');
    expect(selectNotifications(stateAfterFirst)[0].read).toBe(true);
    expect(selectUnreadCount(stateAfterFirst)).toBe(0);

    await store.dispatch(markAsRead.fulfilled('n1', 'req-2', 'n1'));
    const stateAfterSecond = store.getState();

    expect(selectUnreadCount(stateAfterSecond)).toBe(0);
    expect(selectNotifications(stateAfterSecond)[0].read).toBe(true);
  });

  it('adds live notifications, marks all as read and clears the list', async () => {
    store.dispatch(addNotification({ _id: 'n1', read: false, text: 'Message' }));
    store.dispatch(addNotification({ _id: 'n2', read: true, text: 'Like' }));

    let state = store.getState();
    expect(selectNotifications(state).map((item) => item._id)).toEqual(['n2', 'n1']);
    expect(selectUnreadCount(state)).toBe(1);

    await store.dispatch(markAllRead.fulfilled(true, 'req-3'));
    state = store.getState();

    expect(selectNotifications(state).every((item) => item.read)).toBe(true);
    expect(selectUnreadCount(state)).toBe(0);

    store.dispatch(clearNotifications());
    state = store.getState();

    expect(selectNotifications(state)).toEqual([]);
    expect(selectUnreadCount(state)).toBe(0);
  });
});
