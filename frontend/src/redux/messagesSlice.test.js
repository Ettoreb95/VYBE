import { configureStore } from '@reduxjs/toolkit';
import { vi } from 'vitest';
import messagesReducer, { fetchConversations } from './messagesSlice';
import * as messagesApi from '../api/messages';
import monitoring from '../monitoring';

vi.mock('../api/messages');
vi.mock('../monitoring', () => ({
  default: {
    init: () => {},
    captureException: vi.fn(),
    captureMessage: vi.fn(),
  },
}));

describe('messagesSlice', () => {
  let store;

  beforeEach(() => {
    store = configureStore({
      reducer: {
        messages: messagesReducer,
      },
    });
    vi.clearAllMocks();
  });

  it('does not captureException on 503 and returns structured error', async () => {
    messagesApi.getConversations.mockRejectedValue({
      response: {
        status: 503,
        data: { code: 'SERVICE_UNAVAILABLE', message: 'Backend not available' },
      },
      message: 'Request failed with status code 503',
    });

    await store.dispatch(fetchConversations());

    const state = store.getState().messages;
    expect(monitoring.captureException).not.toHaveBeenCalled();
    expect(state.error).toEqual({
      code: 'SERVICE_UNAVAILABLE',
      message: 'Backend not available',
    });
  });

  it('capturesException on unexpected errors', async () => {
    messagesApi.getConversations.mockRejectedValue({
      response: {
        status: 500,
        data: { code: 'SERVER_ERROR', message: 'Boom' },
      },
      message: 'Request failed with status code 500',
    });

    await store.dispatch(fetchConversations());

    const state = store.getState().messages;
    expect(monitoring.captureException).toHaveBeenCalledTimes(1);
    expect(state.error).toEqual({
      code: 'SERVER_ERROR',
      message: 'Boom',
    });
  });
});
