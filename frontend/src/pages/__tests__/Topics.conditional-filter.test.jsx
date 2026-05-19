import React from 'react';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import Topics from '../Topics';
import { renderWithProviders } from '../../../tests/testUtils.jsx';

describe('Topics conditional filtering', () => {
  beforeEach(() => {
    globalThis.__VYBE_TEST_DISABLE_I18N_PRELOAD__ = true;
    document.cookie = 'vybe_lang=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/';
    document.documentElement.lang = 'it';
    document.documentElement.dir = 'ltr';
    localStorage.clear();
  });

  afterEach(() => {
    delete globalThis.__VYBE_TEST_DISABLE_I18N_PRELOAD__;
    document.cookie = 'vybe_lang=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/';
    localStorage.clear();
  });

  it('mostra la sezione Trending solo quando viene selezionato "Trending"', async () => {
    renderWithProviders(<Topics />, { route: '/topics' });

    await waitFor(() => {
      expect(screen.getByTestId('topics-root')).toBeInTheDocument();
      expect(screen.getByText(/Argomenti|topics\.page\.title/)).toBeInTheDocument();
    });

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /Trending|topics\.page\.filters\.trending/ }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: /Seguiti|topics\.page\.filters\.followed/ }),
      ).toBeInTheDocument();
    });

    expect(screen.queryByTestId('topics-trending')).toBeNull();
    expect(screen.getByTestId('topics-grid')).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: /Trending|topics\.page\.filters\.trending/ }),
    );

    const trending = await screen.findByTestId('topics-trending');
    expect(screen.queryByTestId('topics-grid')).toBeNull();

    const trendingGrid = trending.querySelector('div.grid');
    expect(trendingGrid).not.toBeNull();
    expect(trendingGrid.className).toContain('md:grid-cols-2');
    expect(trendingGrid.className).toContain('lg:grid-cols-3');

    const orderedItems = Array.from(
      trending.querySelectorAll('[data-testid^="topics-trending-item-"]'),
    );
    expect(orderedItems.length).toBeGreaterThan(0);
    expect(orderedItems[0].getAttribute('data-testid')).toBe(
      'topics-trending-item-attualita-globale',
    );

    const ranks = orderedItems.slice(0, 5).map((el) => {
      const rank = el.querySelector('[data-testid^="topics-trending-rank-"]');
      return String(rank?.textContent || '').trim();
    });
    expect(ranks).toEqual(['1', '2', '3', '4', '5']);

    const interactions = orderedItems.map((el) =>
      el.querySelector('[data-testid^="topics-trending-interactions-"]'),
    );
    expect(interactions.every(Boolean)).toBe(true);
  }, 10000);

  it('permette di invertire l’ordinamento in Trending (desc/asc) con indicatore visivo', async () => {
    renderWithProviders(<Topics />, { route: '/topics' });

    await waitFor(() => {
      expect(screen.getByTestId('topics-root')).toBeInTheDocument();
      expect(screen.getByTestId('topics-grid')).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole('button', { name: /Trending|topics\.page\.filters\.trending/ }),
    );

    const trending = await screen.findByTestId('topics-trending');
    const sortButton = await screen.findByTestId('topics-trending-sort');

    await waitFor(() => {
      const items = Array.from(trending.querySelectorAll('[data-testid^="topics-trending-item-"]'));
      expect(items.length).toBeGreaterThan(0);
      expect(items[0].getAttribute('data-testid')).toBe('topics-trending-item-attualita-globale');
    });

    fireEvent.click(sortButton);

    await waitFor(() => {
      const items = Array.from(trending.querySelectorAll('[data-testid^="topics-trending-item-"]'));
      expect(items.length).toBeGreaterThan(0);
      expect(items[0].getAttribute('data-testid')).toBe(
        'topics-trending-item-refrigerazione-industriale',
      );
    });

    fireEvent.click(sortButton);

    await waitFor(() => {
      const items = Array.from(trending.querySelectorAll('[data-testid^="topics-trending-item-"]'));
      expect(items.length).toBeGreaterThan(0);
      expect(items[0].getAttribute('data-testid')).toBe('topics-trending-item-attualita-globale');
    });
  }, 10000);

  it('mantiene layout coerente e mostra empty state quando la ricerca non ha risultati', async () => {
    renderWithProviders(<Topics />, { route: '/topics?q=__no_results__' });

    await waitFor(() => {
      expect(screen.getByTestId('topics-root')).toBeInTheDocument();
      expect(screen.getByTestId('topics-empty')).toBeInTheDocument();
    });
  });

  it('filtra in tempo reale i topic seguiti caricando le iscrizioni dinamicamente', async () => {
    localStorage.setItem(
      'vybe_topic_subs:anon',
      JSON.stringify(['tecnologia', 'intelligenza-artificiale']),
    );

    renderWithProviders(<Topics />, { route: '/topics' });

    await waitFor(() => {
      expect(screen.getByTestId('topics-pillbar')).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: /Seguiti|topics\.page\.filters\.followed/ }),
      ).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole('button', { name: /Seguiti|topics\.page\.filters\.followed/ }),
    );

    await waitFor(() => {
      expect(screen.getByText('Tecnologia')).toBeInTheDocument();
      expect(screen.getByText('Intelligenza artificiale')).toBeInTheDocument();
      expect(screen.queryByText('Crescita personale')).toBeNull();
      expect(screen.queryByTestId('topics-trending')).toBeNull();
    });
  });
});
