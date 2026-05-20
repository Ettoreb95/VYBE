import { useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import * as userApi from '../api/userApi';
import { encryptPrivateKeyWithPassword, generateUserKeyPair } from '../utils/crypto';

export function E2ESetupBanner() {
  const { currentUser } = useSelector((state) => state.user);
  const [status, setStatus] = useState('unknown'); // unknown | hasKeys | noKeys
  const [isOpen, setIsOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      if (!currentUser) return;
      try {
        const res = await userApi.getMyE2EKeys();
        const data = res?.data || res?.keys || res;
        const has = Boolean(data?.publicKeyBase64 || data?.publicKey);
        if (!cancelled) setStatus(has ? 'hasKeys' : 'noKeys');
      } catch {
        if (!cancelled) setStatus('noKeys');
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [currentUser]);

  const visible = useMemo(() => {
    if (!currentUser) return false;
    if (import.meta.env.VITE_DEMO === '1') return false;
    return status === 'noKeys';
  }, [currentUser, status]);

  const onActivate = async () => {
    setError(null);
    setIsSubmitting(true);
    try {
      if (!password || password.length < 6) {
        throw new Error('PASSWORD_REQUIRED');
      }
      const { publicKeyBase64, privateKeyBase64 } = await generateUserKeyPair();
      const encryptedPrivateKey = await encryptPrivateKeyWithPassword(privateKeyBase64, password);
      await userApi.registerE2EKeys({ publicKeyBase64, encryptedPrivateKey });
      setStatus('hasKeys');
      setIsOpen(false);
      setPassword('');
    } catch (e) {
      const msg =
        String(e?.message || '') === 'PASSWORD_REQUIRED'
          ? 'Inserisci una password valida'
          : 'Impossibile attivare E2E. Riprova.';
      setError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!visible) return null;

  return (
    <div className="mb-4 rounded-lg border border-indigo-200 bg-indigo-50 p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="font-semibold text-indigo-900">
            Proteggi i tuoi messaggi con crittografia end-to-end
          </div>
          <div className="text-sm text-indigo-800">
            Attiva E2E per cifrare i messaggi direttamente sul tuo dispositivo.
          </div>
        </div>
        <button
          onClick={() => setIsOpen(true)}
          className="rounded bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          Attiva E2E
        </button>
      </div>

      {isOpen ? (
        <div className="mt-4 rounded border border-indigo-200 bg-white p-3">
          <div className="text-sm font-medium text-gray-900">Conferma la tua password</div>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded border border-gray-300 px-3 py-2 text-sm"
              placeholder="Password"
              autoComplete="current-password"
            />
            <div className="flex gap-2">
              <button
                onClick={onActivate}
                disabled={isSubmitting}
                className="rounded bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {isSubmitting ? 'Attivazione…' : 'Conferma'}
              </button>
              <button
                onClick={() => {
                  setIsOpen(false);
                  setError(null);
                  setPassword('');
                }}
                className="rounded border border-gray-300 px-4 py-2 text-sm hover:bg-gray-50"
              >
                Annulla
              </button>
            </div>
          </div>
          {error ? <div className="mt-2 text-sm text-red-600">{error}</div> : null}
        </div>
      ) : null}
    </div>
  );
}

export default E2ESetupBanner;
