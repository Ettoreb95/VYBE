import { useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { disable2FA, setup2FA, verify2FA } from '../../api/authApi';
import { useLanguage } from '../../contexts/LanguageContext';
import { setCurrentUser } from '../../redux/userSlice';

export default function TwoFactorSetup() {
  const { t } = useLanguage();
  const dispatch = useDispatch();
  const currentUser = useSelector((state) => state.user.currentUser);
  const [qrCodeSvg, setQrCodeSvg] = useState('');
  const [token, setToken] = useState('');
  const [status, setStatus] = useState('idle'); // idle | setup | done
  const [error, setError] = useState(null);
  const [backupCodes, setBackupCodes] = useState([]);
  const [disablePassword, setDisablePassword] = useState('');
  const [disableOtp, setDisableOtp] = useState('');
  const [loading, setLoading] = useState(false);

  const isAuthenticatorEnabled = useMemo(
    () => Boolean(currentUser?.twoFactorEnabled && currentUser?.twoFactorMethod === 'app'),
    [currentUser?.twoFactorEnabled, currentUser?.twoFactorMethod],
  );

  const syncCurrentUser = (patch) => {
    if (!currentUser) return;
    dispatch(setCurrentUser({ ...currentUser, ...patch }));
  };

  const startSetup = async () => {
    try {
      setLoading(true);
      setError(null);
      setBackupCodes([]);
      const data = await setup2FA();
      setQrCodeSvg(data.qrCodeSvg || '');
      setStatus('setup');
    } catch (err) {
      setError(err.response?.data?.message || t('accountSecurity.setupError'));
    } finally {
      setLoading(false);
    }
  };

  const confirmSetup = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await verify2FA(token);
      setBackupCodes(Array.isArray(data?.backupCodes) ? data.backupCodes : []);
      syncCurrentUser({ twoFactorEnabled: true, twoFactorMethod: 'app' });
      setStatus('done');
    } catch (err) {
      setError(err.response?.data?.message || t('accountSecurity.invalidCode'));
    } finally {
      setLoading(false);
    }
  };

  const handleDisable = async () => {
    try {
      setLoading(true);
      setError(null);
      await disable2FA({ password: disablePassword, otp: disableOtp });
      syncCurrentUser({ twoFactorEnabled: false, twoFactorMethod: 'app' });
      setDisablePassword('');
      setDisableOtp('');
      setBackupCodes([]);
      setQrCodeSvg('');
      setToken('');
      setStatus('idle');
    } catch (err) {
      setError(err.response?.data?.message || t('accountSecurity.invalidCode'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-[var(--bg-card)] p-6 rounded-lg shadow-sm border border-[var(--border)]">
      <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-4">
        {t('accountSecurity.twoFactorTitle')}
      </h3>

      {error && <div className="mb-4 p-3 bg-red-100 text-red-700 rounded-md text-sm">{error}</div>}

      {isAuthenticatorEnabled && (
        <div>
          <div className="mb-4 rounded-md border border-green-200 bg-green-50 p-3 text-sm text-green-700">
            L&apos;autenticazione a due fattori con app authenticator e&apos; attiva.
          </div>

          {backupCodes.length > 0 && (
            <div className="mb-4 rounded-md border border-[var(--border)] bg-[var(--bg-elevated)] p-4">
              <p className="mb-3 text-sm font-medium text-[var(--text-primary)]">
                Backup code da salvare subito:
              </p>
              <div className="grid grid-cols-2 gap-2">
                {backupCodes.map((code) => (
                  <code
                    key={code}
                    className="rounded-md bg-[var(--bg-base)] px-3 py-2 text-center text-sm font-semibold text-[var(--text-primary)]"
                  >
                    {code}
                  </code>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-3 rounded-md border border-[var(--border)] bg-[var(--bg-elevated)] p-4">
            <p className="text-sm font-medium text-[var(--text-primary)]">Disattiva 2FA</p>
            <input
              type="password"
              placeholder={t('accountSecurity.currentPassword')}
              value={disablePassword}
              onChange={(e) => setDisablePassword(e.target.value)}
              className="w-full rounded-md border border-[var(--border)] bg-[var(--bg-base)] px-3 py-2 text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />
            <input
              type="text"
              placeholder={t('accountSecurity.codePlaceholder')}
              value={disableOtp}
              onChange={(e) => setDisableOtp(e.target.value.trim().toUpperCase())}
              className="w-full rounded-md border border-[var(--border)] bg-[var(--bg-base)] px-3 py-2 text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />
            <button
              type="button"
              onClick={handleDisable}
              disabled={loading || !disablePassword || !disableOtp}
              className="px-4 py-2 rounded-md border border-[var(--border)] bg-[var(--bg-base)] text-[var(--text-primary)] font-medium hover:bg-[var(--bg-elevated)] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? t('common.loading') : 'Disattiva 2FA'}
            </button>
          </div>
        </div>
      )}

      {!isAuthenticatorEnabled && status === 'idle' && (
        <div>
          <p className="text-[var(--text-muted)] mb-4">{t('accountSecurity.twoFactorDesc')}</p>
          <button
            type="button"
            onClick={startSetup}
            disabled={loading}
            className="px-4 py-2 bg-[var(--accent)] text-white rounded-md hover:opacity-90 transition-opacity font-medium disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? t('common.loading') : t('accountSecurity.enable2FA')}
          </button>
        </div>
      )}

      {!isAuthenticatorEnabled && status === 'setup' && (
        <div className="space-y-4">
          <p className="text-[var(--text-primary)] font-medium">1. {t('accountSecurity.scanQR')}</p>
          <div
            className="mx-auto flex w-fit justify-center rounded-lg bg-white p-4"
            dangerouslySetInnerHTML={{ __html: qrCodeSvg }}
          />

          <p className="text-xs text-[var(--text-muted)] text-center">
            Se preferisci, puoi anche salvare i backup code dopo l&apos;attivazione e usarli al
            login.
          </p>

          <div className="mt-4">
            <p className="text-[var(--text-primary)] font-medium mb-2">
              2. {t('accountSecurity.enterCode')}
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder={t('accountSecurity.codePlaceholder')}
                value={token}
                onChange={(e) => setToken(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="px-3 py-2 border border-[var(--border)] rounded-md bg-[var(--bg-base)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)] w-32 text-center tracking-widest"
              />
              <button
                type="button"
                onClick={confirmSetup}
                disabled={loading || token.length !== 6}
                className="px-4 py-2 bg-[var(--accent)] text-white rounded-md hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? t('common.loading') : t('common.confirm')}
              </button>
            </div>
          </div>
        </div>
      )}

      {status === 'done' && !isAuthenticatorEnabled && null}
    </div>
  );
}
