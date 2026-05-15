import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LanguageProvider } from '../../../contexts/LanguageContext';
import LeftSidebar from '../LeftSidebar';

vi.mock('../../../hooks/useCurrentUser', () => ({
  default: () => ({ currentUser: { _id: 'u1', username: 'testuser' } }),
}));

describe('LeftSidebar i18n', () => {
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

  it.each([
    ['en', { explore: 'Explore', settings: 'Settings' }],
    ['de', { explore: 'Entdecken', settings: 'Einstellungen' }],
    ['fr', { explore: 'Explorer', settings: 'Paramètres' }],
    ['es', { explore: 'Explorar', settings: 'Configuración' }],
    ['pt-BR', { explore: 'Explorar', settings: 'Configurações' }],
    ['ru', { explore: 'Обзор', settings: 'Настройки' }],
    ['tr', { explore: 'Keşfet', settings: 'Ayarlar' }],
    ['ja', { explore: '探索', settings: '設定' }],
    ['ar', { explore: 'استكشاف', settings: 'الإعدادات' }],
    ['zh-CN', { explore: '发现', settings: '设置' }],
  ])('nav labels match selected language (%s)', async (lang, expected) => {
    document.cookie = `vybe_lang=${encodeURIComponent(lang)}; Path=/`;

    render(
      <MemoryRouter initialEntries={['/']}>
        <LanguageProvider>
          <LeftSidebar />
        </LanguageProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText(expected.explore)).toBeInTheDocument();
      expect(screen.getByText(expected.settings)).toBeInTheDocument();
    });
  });
});
