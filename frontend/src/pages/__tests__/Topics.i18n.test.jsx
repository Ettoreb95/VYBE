import React from 'react';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Topics from '../Topics';
import { LanguageProvider, useLanguage } from '../../contexts/LanguageContext';
import notificationsReducer from '../../redux/notificationsSlice';

const renderTopics = (ui, { route = '/topics' } = {}) => {
  const store = configureStore({
    reducer: {
      user: (
        state = {
          currentUser: null,
          isInitialized: true,
          loading: false,
          error: null,
        },
      ) => state,
      notifications: notificationsReducer,
    },
    preloadedState: {
      notifications: {
        items: [],
        unreadCount: 0,
        loading: false,
        error: null,
      },
    },
  });

  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[route]}>
        <LanguageProvider>{ui}</LanguageProvider>
      </MemoryRouter>
    </Provider>,
  );
};

describe('Topics page i18n', () => {
  beforeEach(() => {
    globalThis.__VYBE_TEST_DISABLE_I18N_PRELOAD__ = false;
    globalThis.__VYBE_TEST_I18N__ = {
      language: 'it',
      fallbackLanguage: 'en',
      resources: {
        it: {
          topics: {
            page: {
              title: 'Topics',
              subtitle: 'Scopri e segui i topic che ti interessano.',
              filters: {
                all: 'Tutti',
                trending: 'Trending',
                followed: 'Seguiti',
              },
              followers: 'follower',
            },
          },
        },
        'zh-CN': {
          topics: {
            page: {
              title: '话题',
              subtitle: '发现并关注你感兴趣的话题。',
              filters: {
                all: '全部',
                trending: '热门',
                followed: '已关注',
              },
              followers: '关注者',
            },
          },
        },
        fr: {
          topics: {
            page: {
              title: 'Sujets',
              subtitle: 'Decouvrez et suivez les sujets qui vous interessent.',
              filters: {
                all: 'Tous',
                trending: 'Tendance',
                followed: 'Suivis',
              },
              followers: 'abonnes',
            },
          },
        },
        en: {
          topics: {
            page: {
              title: 'Topics',
              subtitle: 'Discover and follow topics you care about.',
              filters: {
                all: 'All',
                trending: 'Trending',
                followed: 'Followed',
              },
              followers: 'followers',
            },
          },
        },
      },
    };
    document.cookie = 'vybe_lang=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/';
    document.documentElement.lang = 'it';
    document.documentElement.dir = 'ltr';
  });

  afterEach(() => {
    delete globalThis.__VYBE_TEST_DISABLE_I18N_PRELOAD__;
    delete globalThis.__VYBE_TEST_I18N__;
    document.cookie = 'vybe_lang=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/';
  });

  it('updates static labels when switching language multiple times', async () => {
    const Controls = () => {
      const { setLanguage } = useLanguage();
      return (
        <div>
          <button onClick={() => setLanguage('it')}>it</button>
          <button onClick={() => setLanguage('zh-CN')}>zh</button>
          <button onClick={() => setLanguage('fr')}>fr</button>
        </div>
      );
    };

    renderTopics(
      <>
        <Controls />
        <Topics />
      </>,
      { route: '/topics' },
    );

    await waitFor(
      () => {
        expect(screen.getByText('Topics')).toBeInTheDocument();
        expect(screen.getByText('Tutti')).toBeInTheDocument();
        expect(screen.getByText('Seguiti')).toBeInTheDocument();
        expect(screen.getByTestId('topics-grid')).toBeInTheDocument();
        expect(screen.getAllByRole('img').length).toBeGreaterThan(0);
      },
      { timeout: 12000 },
    );

    expect(screen.getByTestId('topics-pillbar').closest('.sticky')).not.toBeNull();

    fireEvent.click(screen.getByText('zh'));
    await waitFor(
      () => {
        expect(screen.getByText('话题')).toBeInTheDocument();
        expect(screen.getByText('全部')).toBeInTheDocument();
        expect(screen.getByText('已关注')).toBeInTheDocument();
        expect(screen.getByTestId('topics-grid')).toBeInTheDocument();
      },
      { timeout: 12000 },
    );

    fireEvent.click(screen.getByText('fr'));
    await waitFor(
      () => {
        expect(screen.getByText('Sujets')).toBeInTheDocument();
        expect(screen.getByText('Tous')).toBeInTheDocument();
        expect(screen.getByText('Suivis')).toBeInTheDocument();
        expect(screen.getByTestId('topics-grid')).toBeInTheDocument();
      },
      { timeout: 12000 },
    );

    fireEvent.click(screen.getByText('it'));
    await waitFor(
      () => {
        expect(screen.getByText('Topics')).toBeInTheDocument();
        expect(screen.getByText('Tutti')).toBeInTheDocument();
        expect(screen.getByText('Seguiti')).toBeInTheDocument();
        expect(screen.getByTestId('topics-grid')).toBeInTheDocument();
      },
      { timeout: 12000 },
    );
  }, 30000);
});
