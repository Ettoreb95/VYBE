import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { LanguageProvider } from '../../../contexts/LanguageContext';
import { useLanguage } from '../../../contexts/LanguageContext';
import messagesReducer from '../../../redux/messagesSlice';
import LeftSidebar from '../LeftSidebar';

vi.mock('../../../hooks/useCurrentUser', () => ({
  default: () => ({ currentUser: { _id: 'u1', username: 'testuser' } }),
}));

describe('LeftSidebar i18n', () => {
  const renderWithProviders = (ui) => {
    const store = configureStore({
      reducer: {
        messages: messagesReducer,
      },
    });

    return render(<Provider store={store}>{ui}</Provider>);
  };

  beforeEach(() => {
    globalThis.__VYBE_TEST_DISABLE_I18N_PRELOAD__ = true;
    document.cookie = 'vybe_lang=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/';
    document.documentElement.lang = 'it';
    document.documentElement.dir = 'ltr';
    localStorage.removeItem('vybe_topics_view');
  });

  afterEach(() => {
    delete globalThis.__VYBE_TEST_DISABLE_I18N_PRELOAD__;
    document.cookie = 'vybe_lang=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/';
  });

  it.each([
    ['en', { home: 'Home', favorites: 'Favorites', topics: 'Topics' }],
    ['de', { home: 'Startseite', favorites: 'Favoriten', topics: 'Themen' }],
    ['fr', { home: 'Accueil', favorites: 'Favoris', topics: 'Sujets' }],
    ['es', { home: 'Inicio', favorites: 'Favoritos', topics: 'Temas' }],
    ['pt-BR', { home: 'Início', favorites: 'Favoritos', topics: 'Tópicos' }],
    ['ru', { home: 'Главная', favorites: 'Избранное', topics: 'Темы' }],
    ['tr', { home: 'Ana Sayfa', favorites: 'Favoriler', topics: 'Konular' }],
    ['ja', { home: 'ホーム', favorites: 'お気に入り', topics: 'トピック' }],
    ['ar', { home: 'الرئيسية', favorites: 'المفضلة', topics: 'المواضيع' }],
    ['zh-CN', { home: '首页', favorites: '收藏', topics: '话题' }],
  ])('nav labels match selected language (%s)', async (lang, expected) => {
    document.cookie = `vybe_lang=${encodeURIComponent(lang)}; Path=/`;

    renderWithProviders(
      <MemoryRouter initialEntries={['/']}>
        <LanguageProvider>
          <LeftSidebar />
        </LanguageProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText(expected.home)).toBeInTheDocument();
      expect(screen.getByText(expected.favorites)).toBeInTheDocument();
      expect(screen.getByText(expected.topics)).toBeInTheDocument();
    });
  });

  it('updates Topics and Favorites labels when switching language multiple times', async () => {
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

    document.cookie = `vybe_lang=${encodeURIComponent('it')}; Path=/`;

    renderWithProviders(
      <MemoryRouter initialEntries={['/']}>
        <LanguageProvider>
          <Controls />
          <LeftSidebar />
        </LanguageProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Home')).toBeInTheDocument();
      expect(screen.getByText('Preferiti')).toBeInTheDocument();
      expect(screen.getByText('Argomenti')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('zh'));
    await waitFor(() => {
      expect(screen.getByText('首页')).toBeInTheDocument();
      expect(screen.getByText('收藏')).toBeInTheDocument();
      expect(screen.getByText('话题')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('fr'));
    await waitFor(() => {
      expect(screen.getByText('Accueil')).toBeInTheDocument();
      expect(screen.getByText('Favoris')).toBeInTheDocument();
      expect(screen.getByText('Sujets')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('it'));
    await waitFor(() => {
      expect(screen.getByText('Home')).toBeInTheDocument();
      expect(screen.getByText('Preferiti')).toBeInTheDocument();
      expect(screen.getByText('Argomenti')).toBeInTheDocument();
    });
  });
});
