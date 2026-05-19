import React from 'react';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LanguageProvider, useLanguage } from '../../../contexts/LanguageContext';
import Footer from '../Footer';

describe('Footer i18n', () => {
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
    ['en', { privacy: 'Privacy policy', terms: 'Terms of service', contact: 'Contact' }],
    ['it', { privacy: 'Privacy policy', terms: 'Termini di servizio', contact: 'Contatti' }],
    ['de', { privacy: 'Datenschutzerklärung', terms: 'Nutzungsbedingungen', contact: 'Kontakt' }],
    [
      'fr',
      {
        privacy: 'Politique de confidentialité',
        terms: "Conditions d'utilisation",
        contact: 'Contact',
      },
    ],
    [
      'es',
      { privacy: 'Política de privacidad', terms: 'Términos del servicio', contact: 'Contacto' },
    ],
    [
      'pt-BR',
      { privacy: 'Política de privacidade', terms: 'Termos de serviço', contact: 'Contato' },
    ],
    [
      'ru',
      {
        privacy: 'Политика конфиденциальности',
        terms: 'Условия использования',
        contact: 'Контакты',
      },
    ],
    ['tr', { privacy: 'Gizlilik Politikası', terms: 'Hizmet Şartları', contact: 'İletişim' }],
    ['ja', { privacy: 'プライバシーポリシー', terms: '利用規約', contact: 'お問い合わせ' }],
    ['ar', { privacy: 'سياسة الخصوصية', terms: 'شروط الخدمة', contact: 'اتصل بنا' }],
    ['zh-CN', { privacy: '隐私政策', terms: '服务条款', contact: '联系我们' }],
  ])('renders translated footer links (%s)', async (lang, expected) => {
    document.cookie = `vybe_lang=${encodeURIComponent(lang)}; Path=/`;

    render(
      <MemoryRouter initialEntries={['/']}>
        <LanguageProvider>
          <Footer />
        </LanguageProvider>
      </MemoryRouter>,
    );

    await waitFor(
      () => {
        const privacy = screen.getByRole('link', { name: expected.privacy });
        const terms = screen.getByRole('link', { name: expected.terms });
        const contact = screen.getByRole('link', { name: expected.contact });

        expect(privacy).toHaveAttribute('href', '/privacy');
        expect(terms).toHaveAttribute('href', '/terms');
        expect(contact).toHaveAttribute('href', '/contact');

        expect(privacy).toHaveAttribute('title', expected.privacy);
        expect(terms).toHaveAttribute('title', expected.terms);
        expect(contact).toHaveAttribute('title', expected.contact);
      },
      { timeout: 12000 },
    );
  });

  it('updates link labels and attributes when switching language multiple times', async () => {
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

    render(
      <MemoryRouter initialEntries={['/']}>
        <LanguageProvider>
          <Controls />
          <Footer />
        </LanguageProvider>
      </MemoryRouter>,
    );

    await waitFor(
      () => {
        const terms = screen.getByRole('link', { name: 'Termini di servizio' });
        expect(terms).toHaveAttribute('title', 'Termini di servizio');
      },
      { timeout: 12000 },
    );

    fireEvent.click(screen.getByText('zh'));
    await waitFor(
      () => {
        const terms = screen.getByRole('link', { name: '服务条款' });
        expect(terms).toHaveAttribute('title', '服务条款');
      },
      { timeout: 12000 },
    );

    fireEvent.click(screen.getByText('fr'));
    await waitFor(
      () => {
        const terms = screen.getByRole('link', { name: "Conditions d'utilisation" });
        expect(terms).toHaveAttribute('title', "Conditions d'utilisation");
      },
      { timeout: 12000 },
    );
  });
});
