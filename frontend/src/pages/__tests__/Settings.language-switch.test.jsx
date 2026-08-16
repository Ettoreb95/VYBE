import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter } from 'react-router-dom';
import { LanguageProvider, useLanguage } from '../../contexts/LanguageContext';
import userReducer from '../../redux/userSlice';
import Settings from '../Settings';

const Harness = () => {
  const { setLanguage } = useLanguage();
  return (
    <button type="button" onClick={() => setLanguage('fr')}>
      Switch FR
    </button>
  );
};

vi.mock('../../hooks/useCurrentUser', () => ({
  default: () => ({ loading: false, currentUser: { _id: 'u1' } }),
}));

describe('Settings language switch', () => {
  beforeEach(() => {
    globalThis.__VYBE_TEST_DISABLE_I18N_PRELOAD__ = false;
    globalThis.__VYBE_TEST_I18N__ = {
      resources: {
        it: {
          settings: {
            title: 'Impostazioni',
            loginRequired: 'Accedi per visualizzare le impostazioni.',
            tabs: {
              account: 'Account',
              privacy: 'Privacy',
              notifications: 'Notifiche',
              security: 'Sicurezza',
              appearance: 'Aspetto',
              danger: 'Zona pericolosa',
            },
            account: {
              title: 'Account',
              subtitle: 'Cambia email, username e password.',
              changeEmail: 'Cambia Email',
              changeUsername: 'Cambia Username',
              usernameUnavailable: 'Username non disponibile',
              changePassword: 'Cambia Password',
            },
            security: {
              title: 'Sicurezza',
              disable2FA: 'Disabilita 2FA',
              noActiveSessions: 'Nessuna sessione attiva trovata.',
              device: 'Dispositivo',
              revoke: 'Revoca',
              accessLogs: 'Storico accessi',
              noRecentAccess: 'Nessun accesso recente.',
            },
            danger: {
              subtitle: 'Elimina definitivamente il tuo account e tutti i dati.',
              deleteAccount: 'Elimina Account',
            },
          },
          common: { save: 'Salva', loading: 'Caricamento...' },
          auth: { emailPlaceholder: 'nuova@email.com' },
          accountSecurity: {
            currentPassword: 'Password Attuale',
            newPassword: 'Nuova Password',
            confirmPassword: 'Conferma Password',
            sessions: 'Sessioni attive',
            logoutAll: 'Disconnetti tutti i dispositivi',
          },
        },
        fr: {
          settings: {
            title: 'Paramètres',
            loginRequired: 'Connectez-vous pour modifier les paramètres',
            tabs: {
              account: 'Compte',
              privacy: 'Confidentialité',
              notifications: 'Notifications',
              security: 'Sécurité',
              appearance: 'Apparence',
              danger: 'Zone dangereuse',
            },
            account: {
              title: 'Compte',
              subtitle: 'Modifiez l’e-mail, le nom d’utilisateur et le mot de passe.',
              changeEmail: 'Modifier l’e-mail',
              changeUsername: 'Modifier le nom d’utilisateur',
              usernameUnavailable: 'Nom d’utilisateur indisponible',
              changePassword: 'Modifier le mot de passe',
            },
            security: {
              title: 'Sécurité',
              disable2FA: 'Désactiver la 2FA',
              noActiveSessions: 'Aucune session active trouvée.',
              device: 'Appareil',
              revoke: 'Révoquer',
              accessLogs: 'Historique des accès',
              noRecentAccess: 'Aucun accès récent.',
            },
            danger: {
              subtitle: 'Supprimez définitivement votre compte et toutes les données.',
              deleteAccount: 'Supprimer le compte',
            },
          },
          common: { save: 'Enregistrer', loading: 'Chargement...' },
          auth: { emailPlaceholder: 'vous@email.com' },
          accountSecurity: {
            currentPassword: 'Mot de passe actuel',
            newPassword: 'Nouveau mot de passe',
            confirmPassword: 'Confirmer le mot de passe',
            sessions: 'Sessions actives',
            logoutAll: 'Se déconnecter de tous les appareils',
          },
        },
        en: { settings: { title: 'Settings' } },
      },
    };
    document.cookie = 'vybe_lang=it; Path=/';
    document.documentElement.lang = 'it';
    document.documentElement.dir = 'ltr';
    window.history.pushState({}, '', '/settings?tab=account');
  });

  afterEach(() => {
    delete globalThis.__VYBE_TEST_DISABLE_I18N_PRELOAD__;
    delete globalThis.__VYBE_TEST_I18N__;
  });

  it('aggiorna tab e contenuto quando cambia lingua', async () => {
    const store = configureStore({
      reducer: { user: userReducer },
      preloadedState: {
        user: {
          currentUser: { _id: 'u1', username: 'testuser', uiPrefs: { language: 'it' } },
          isInitialized: true,
          loading: false,
          error: null,
        },
      },
    });

    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/settings?tab=account']}>
          <LanguageProvider>
            <Harness />
            <Settings />
          </LanguageProvider>
        </MemoryRouter>
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Impostazioni')).toBeInTheDocument();
      expect(screen.getAllByText('Aspetto').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Account').length).toBeGreaterThan(0);
    });

    screen.getByText('Switch FR').click();

    await waitFor(() => {
      expect(screen.getByText('Paramètres')).toBeInTheDocument();
      expect(screen.getAllByText('Apparence').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Compte').length).toBeGreaterThan(0);
    });
  });
});
