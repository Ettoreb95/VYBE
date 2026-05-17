import { describe, it, expect } from 'vitest';
import reducer, { updateUserSettings } from './userSlice';

describe('userSlice updateUserSettings optimistic merge', () => {
  it('updates currentUser.uiPrefs.language on pending (so App sync does not revert language on refresh)', () => {
    const initialState = {
      currentUser: {
        _id: 'u1',
        username: 'test',
        uiPrefs: { language: 'it', density: 'comfortable', feedLayout: 'card' },
      },
      onlineUsers: [],
      notificationCount: 0,
      loading: false,
      error: null,
      isInitialized: true,
      updateStatus: 'idle',
      updateError: null,
      settingsUpdateStatus: 'idle',
      settingsUpdateError: null,
      authStatus: 'idle',
      authError: null,
    };

    const action = updateUserSettings.pending('req-1', { uiPrefs: { language: 'fr' } });

    const next = reducer(initialState, action);
    expect(next.settingsUpdateStatus).toBe('loading');
    expect(next.currentUser.uiPrefs.language).toBe('fr');
  });
});
