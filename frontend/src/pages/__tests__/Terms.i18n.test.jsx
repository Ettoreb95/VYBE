import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LanguageProvider, useLanguage } from '../../contexts/LanguageContext';
import Terms from '../Terms';
import itLocale from '../../locales/it.json';
import enLocale from '../../locales/en.json';
import deLocale from '../../locales/de.json';
import frLocale from '../../locales/fr.json';
import esLocale from '../../locales/es.json';
import ptBRLocale from '../../locales/pt-BR.json';
import ruLocale from '../../locales/ru.json';
import trLocale from '../../locales/tr.json';
import jaLocale from '../../locales/ja.json';
import arLocale from '../../locales/ar.json';
import zhCNLocale from '../../locales/zh-CN.json';

vi.mock('../../components/Layout/SimpleLayout', () => ({
  default: ({ children }) => <div>{children}</div>,
}));

const Controls = () => {
  const { setLanguage } = useLanguage();
  return (
    <div>
      <button type="button" onClick={() => setLanguage('it')}>
        it
      </button>
      <button type="button" onClick={() => setLanguage('zh-CN')}>
        zh
      </button>
      <button type="button" onClick={() => setLanguage('fr')}>
        fr
      </button>
    </div>
  );
};

describe('Terms i18n', () => {
  beforeEach(() => {
    globalThis.__VYBE_TEST_DISABLE_I18N_PRELOAD__ = false;
    globalThis.__VYBE_TEST_I18N__ = {
      resources: {
        it: {
          terms: {
            pageTitle: 'Termini di Servizio',
            pageMeta: 'Ultimo aggiornamento: Marzo 2026',
            documentLines: [
              "H2|**TERMINI E CONDIZIONI D'USO**",
              'SUB|1. PREMESSA',
              'P|Testo di esempio',
            ],
          },
        },
        'zh-CN': {
          terms: {
            pageTitle: '服务条款',
            pageMeta: '最后更新：2026年3月',
            documentLines: ['H2|**使用条款**', 'SUB|1. 引言', 'P|示例文本'],
          },
        },
        fr: {
          terms: {
            pageTitle: "Conditions d'utilisation",
            pageMeta: 'Dernière mise à jour : mars 2026',
            documentLines: [
              'H2|**CONDITIONS D’UTILISATION**',
              'SUB|1. INTRODUCTION',
              'P|Texte exemple',
            ],
          },
        },
        en: {
          terms: {
            pageTitle: 'Terms of Service',
            pageMeta: 'Last updated: March 2026',
            documentLines: [],
          },
        },
      },
    };
    document.cookie = 'vybe_lang=it; Path=/';
  });

  afterEach(() => {
    delete globalThis.__VYBE_TEST_DISABLE_I18N_PRELOAD__;
    delete globalThis.__VYBE_TEST_I18N__;
    document.cookie = 'vybe_lang=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/';
  });

  it('renders terms content and updates on language change', async () => {
    render(
      <MemoryRouter initialEntries={['/terms']}>
        <LanguageProvider>
          <Controls />
          <Terms />
        </LanguageProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Termini di Servizio')).toBeInTheDocument();
      expect(screen.getByText("TERMINI E CONDIZIONI D'USO")).toBeInTheDocument();
      expect(screen.getByText('Testo di esempio')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('zh'));
    await waitFor(() => {
      expect(screen.getByText('服务条款')).toBeInTheDocument();
      expect(screen.getByText('使用条款')).toBeInTheDocument();
      expect(screen.getByText('示例文本')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('fr'));
    await waitFor(() => {
      expect(screen.getByText("Conditions d'utilisation")).toBeInTheDocument();
      expect(screen.getByText('CONDITIONS D’UTILISATION')).toBeInTheDocument();
      expect(screen.getByText('Texte exemple')).toBeInTheDocument();
    });
  });

  it('uses non-English terms content for every supported locale (except en)', () => {
    const locales = [
      ['it', itLocale],
      ['en', enLocale],
      ['de', deLocale],
      ['fr', frLocale],
      ['es', esLocale],
      ['pt-BR', ptBRLocale],
      ['ru', ruLocale],
      ['tr', trLocale],
      ['ja', jaLocale],
      ['ar', arLocale],
      ['zh-CN', zhCNLocale],
    ];

    const englishTitle = 'H2|**TERMS AND CONDITIONS OF USE**';

    for (const [code, locale] of locales) {
      const terms = locale?.terms;
      expect(terms).toBeTruthy();

      const rawFirstLine =
        Array.isArray(terms?.documentLines) && terms.documentLines.length > 0
          ? terms.documentLines[0]
          : typeof terms?.document === 'string'
            ? terms.document.split('\n')[0]
            : '';

      if (code !== 'en') {
        expect(rawFirstLine).not.toBe(englishTitle);
      } else {
        expect(rawFirstLine).toBe(englishTitle);
      }
    }
  });
});
