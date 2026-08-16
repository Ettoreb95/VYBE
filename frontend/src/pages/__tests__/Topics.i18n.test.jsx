import React from 'react';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import Topics from '../Topics';
import { renderWithProviders } from '../../../tests/testUtils.jsx';
import { useLanguage } from '../../contexts/LanguageContext';

describe('Topics page i18n', () => {
  beforeEach(() => {
    globalThis.__VYBE_TEST_DISABLE_I18N_PRELOAD__ = true;
    document.cookie = 'vybe_lang=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/';
    document.documentElement.lang = 'it';
    document.documentElement.dir = 'ltr';
  });

  afterEach(() => {
    delete globalThis.__VYBE_TEST_DISABLE_I18N_PRELOAD__;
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

    renderWithProviders(
      <>
        <Controls />
        <Topics />
      </>,
      { route: '/topics' },
    );

    await waitFor(
      () => {
        expect(screen.getByText('Argomenti')).toBeInTheDocument();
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
        expect(screen.getByText('Argomenti')).toBeInTheDocument();
        expect(screen.getByText('Tutti')).toBeInTheDocument();
        expect(screen.getByText('Seguiti')).toBeInTheDocument();
        expect(screen.getByTestId('topics-grid')).toBeInTheDocument();
      },
      { timeout: 12000 },
    );
  }, 20000);
});
