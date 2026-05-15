import React from 'react';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter } from 'react-router-dom';
import Explore from '../Explore';
import Topics from '../Topics';
import { applyFeedLayout } from '../../utils/feedLayout';

vi.mock('../../components/Explore/ExploreHeader', () => ({
  default: () => <div data-testid="explore-header" />,
}));

vi.mock('../../components/Explore/SimilarPersonCard', () => ({
  default: () => <div data-testid="similar-person-card" />,
}));

vi.mock('../../components/Explore/ExploreUserList', () => ({
  default: () => <div data-testid="explore-user-list" />,
}));

vi.mock('../../api/client', () => ({
  default: {
    get: vi.fn().mockResolvedValue({ data: { success: true, users: [], hasMore: false } }),
    post: vi.fn().mockResolvedValue({ data: { success: true } }),
  },
}));

vi.mock('../../utils/mockExploreAlgorithms', () => ({
  getRecommendedThreads: () => ({
    data: [
      {
        id: 't1',
        author: { username: 'alice', avatar: null },
        title: 'Thread 1',
        excerpt: 'Excerpt',
        tags: [],
        metrics: { views: 1, replies: 2 },
        timestamp: 'now',
      },
    ],
    hasMore: false,
  }),
  getTrendingThreads: () => ({
    data: [],
    hasMore: false,
  }),
  getCachedData: () => null,
  setCachedData: () => {},
}));

const createStore = (preloadedState) =>
  configureStore({
    reducer: {
      user: (state = {}) => state,
    },
    preloadedState,
  });

describe('Feed layout integration (feed-item presence)', () => {
  const originalIntersectionObserver = globalThis.IntersectionObserver;

  beforeAll(() => {
    globalThis.IntersectionObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  });

  afterAll(() => {
    globalThis.IntersectionObserver = originalIntersectionObserver;
  });

  it('Explore: i thread item hanno classe feed-item', async () => {
    vi.useFakeTimers();
    const store = createStore({ user: { currentUser: { _id: 'u1', following: [] } } });

    applyFeedLayout('list');
    expect(document.documentElement.getAttribute('data-feed-layout')).toBe('list');

    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/explore']}>
          <Explore />
        </MemoryRouter>
      </Provider>,
    );

    await vi.runAllTimersAsync();

    const title = await screen.findByText('Thread 1');
    expect(title.closest('.feed-item')).toBeTruthy();
    vi.useRealTimers();
  });

  it('Topics: i topic item hanno classe feed-item', () => {
    const store = createStore({ user: { currentUser: { _id: 'u1' } } });

    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/topics']}>
          <Topics />
        </MemoryRouter>
      </Provider>,
    );

    const items = document.querySelectorAll('.feed-item');
    expect(items.length).toBeGreaterThan(0);
  });

  it('CSS globale: contiene regole feed layout (card/list) e transizione', () => {
    const css = readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
    expect(css).toContain('.feed-item');
    expect(css).toContain('transition: all 0.2s ease-in-out');
    expect(css).toContain("[data-feed-layout='card'] .feed-item");
    expect(css).toContain("[data-feed-layout='list'] .feed-item");
  });
});
