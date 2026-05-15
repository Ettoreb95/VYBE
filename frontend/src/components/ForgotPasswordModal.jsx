import React, { useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { forgotPassword, recoverySqChallenge, recoverySqResetPassword } from '../api/authApi';
import { useLanguage } from '../contexts/LanguageContext';

const ForgotPasswordModal = ({ isOpen, onClose }) => {
  const { t } = useLanguage();
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [mode, setMode] = useState('email');
  const [sqStep, setSqStep] = useState('email');
  const [sqChallengeToken, setSqChallengeToken] = useState('');
  const [sqQuestions, setSqQuestions] = useState([]);
  const [sqAnswers, setSqAnswers] = useState({});
  const [sqNewPassword, setSqNewPassword] = useState('');
  const [sqConfirmPassword, setSqConfirmPassword] = useState('');

  const handleEnterToSubmit = (e) => {
    if (e.key !== 'Enter' || e.shiftKey) return;
    e.preventDefault();
    const form = e.currentTarget?.form || e.currentTarget?.closest?.('form');
    if (form && typeof form.requestSubmit === 'function') {
      form.requestSubmit();
    }
  };

  const inputClassName = useMemo(
    () =>
      'appearance-none block w-full px-3 py-3 border border-[var(--border-subtle)] bg-[var(--bg-elevated)] placeholder-[var(--text-secondary)] text-[var(--text-primary)] rounded-[var(--radius-md)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] sm:text-sm transition-colors duration-200 resize-none leading-tight',
    [],
  );

  const questionLabels = useMemo(
    () => ({
      birth_city: 'In quale città sei nato?',
      first_pet: 'Nome del tuo primo animale domestico?',
      first_school: 'Nome della tua prima scuola?',
      favorite_teacher: 'Nome del tuo insegnante preferito?',
      childhood_nickname: 'Qual era il tuo soprannome da bambino?',
      first_job: 'Qual è stato il tuo primo lavoro?',
    }),
    [],
  );

  if (!isOpen) return null;

  const handleClose = () => {
    setStatus('idle');
    setErrorMessage('');
    setFieldError('');
    setEmail('');
    setMode('email');
    setSqStep('email');
    setSqChallengeToken('');
    setSqQuestions([]);
    setSqAnswers({});
    setSqNewPassword('');
    setSqConfirmPassword('');
    onClose();
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setFieldError('');
    const trimmed = email.trim();
    if (!trimmed) {
      setFieldError(t('validation.emailRequired') || t('auth.validation.required'));
      return;
    }
    setStatus('loading');
    try {
      if (mode === 'securityQuestions') {
        const res = await recoverySqChallenge({ email: trimmed });
        const challengeToken = res?.data?.challengeToken || '';
        const questions = Array.isArray(res?.data?.questions) ? res.data.questions : [];
        if (!challengeToken || questions.length === 0) {
          setStatus('error');
          setErrorMessage(
            "Recupero tramite domande non disponibile per questo account. Usa l'invio email.",
          );
          return;
        }
        setSqChallengeToken(challengeToken);
        setSqQuestions(questions);
        setSqAnswers({});
        setSqStep('questions');
        setStatus('idle');
        return;
      }

      await forgotPassword(trimmed);
      setStatus('success');
      setEmail('');
    } catch (err) {
      setStatus('error');
      setErrorMessage(err?.response?.data?.message || t('auth.forgot.errorGeneric'));
    }
  };

  const onSubmitSqReset = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setFieldError('');
    const trimmed = email.trim();
    if (!trimmed) {
      setFieldError(t('validation.emailRequired') || t('auth.validation.required'));
      return;
    }
    if (!sqChallengeToken) {
      setStatus('error');
      setErrorMessage('Sessione di recupero scaduta. Riprova.');
      return;
    }
    if (!sqNewPassword || sqNewPassword !== sqConfirmPassword) {
      setStatus('error');
      setErrorMessage('Le password non coincidono.');
      return;
    }
    const answers = sqQuestions.map((qid) => ({
      questionId: qid,
      answer: sqAnswers[qid] || '',
    }));
    if (answers.some((a) => !String(a.answer || '').trim())) {
      setStatus('error');
      setErrorMessage('Completa tutte le risposte.');
      return;
    }

    setStatus('loading');
    try {
      await recoverySqResetPassword({
        challengeToken: sqChallengeToken,
        answers,
        newPassword: sqNewPassword,
      });
      setStatus('success');
      setSqStep('email');
      setSqChallengeToken('');
      setSqQuestions([]);
      setSqAnswers({});
      setSqNewPassword('');
      setSqConfirmPassword('');
      setEmail('');
    } catch (err) {
      setStatus('error');
      setErrorMessage(err?.response?.data?.message || t('auth.forgot.errorGeneric'));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm transition-opacity duration-300">
      <div className="relative w-full max-w-sm bg-[var(--bg-card)] rounded-[var(--radius-lg)] shadow-xl border border-[var(--border-subtle)] p-6 animate-in fade-in zoom-in duration-200">
        <button
          onClick={handleClose}
          className="absolute top-4 right-4 text-[var(--text-secondary)] hover:text-[var(--text-primary)] focus:outline-none transition-colors"
          aria-label={t('common.close')}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={1.5}
            stroke="currentColor"
            className="w-6 h-6"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        <h3 className="text-xl font-bold text-[var(--text-primary)] mb-2">
          {t('auth.forgot.title')}
        </h3>

        {status === 'success' ? (
          <div className="text-center py-4">
            <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-[var(--success-soft)] mb-4">
              <svg
                className="h-6 w-6 text-[var(--success)]"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M5 13l4 4L19 7"
                />
              </svg>
            </div>
            <p className="text-[var(--text-primary)] mb-6 font-medium">
              {t('auth.forgot.success')}
            </p>
            <button
              onClick={handleClose}
              className="w-full py-2 px-4 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white font-medium rounded-[var(--radius-md)] transition-colors shadow-sm"
            >
              {t('common.close')}
            </button>
          </div>
        ) : (
          <>
            <p className="text-sm text-[var(--text-secondary)] mb-6 leading-relaxed">
              {t('auth.forgot.instructions')}
            </p>

            <div className="flex gap-2 mb-4">
              <button
                type="button"
                onClick={() => {
                  setMode('email');
                  setSqStep('email');
                  setErrorMessage('');
                  setStatus('idle');
                }}
                className={`flex-1 py-2 px-3 rounded-[var(--radius-md)] text-sm font-bold border transition-colors ${
                  mode === 'email'
                    ? 'bg-[var(--accent)] text-white border-transparent'
                    : 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border-[var(--border-subtle)]'
                }`}
              >
                Email
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('securityQuestions');
                  setSqStep('email');
                  setErrorMessage('');
                  setStatus('idle');
                }}
                className={`flex-1 py-2 px-3 rounded-[var(--radius-md)] text-sm font-bold border transition-colors ${
                  mode === 'securityQuestions'
                    ? 'bg-[var(--accent)] text-white border-transparent'
                    : 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border-[var(--border-subtle)]'
                }`}
              >
                Domande
              </button>
            </div>

            {status === 'error' && (
              <div className="bg-[var(--error-soft)] border-l-4 border-[var(--error)] text-[var(--error)] px-4 py-3 rounded-r-[var(--radius-md)] mb-4 text-sm flex items-start">
                <svg className="h-5 w-5 mr-2 flex-shrink-0" viewBox="0 0 20 20" fill="currentColor">
                  <path
                    fillRule="evenodd"
                    d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                    clipRule="evenodd"
                  />
                </svg>
                <span>{errorMessage}</span>
              </div>
            )}

            {mode === 'securityQuestions' && sqStep === 'questions' ? (
              <form onSubmit={onSubmitSqReset} className="space-y-4" noValidate>
                <div>
                  <input
                    type="email"
                    name="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={`${inputClassName} ${fieldError ? 'border-[var(--error)]' : ''}`}
                    placeholder={t('auth.emailPlaceholder') || t('auth.email')}
                    aria-label={t('auth.email')}
                    autoComplete="email"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    disabled={status === 'loading'}
                  />
                  {fieldError && <p className="mt-1 text-sm text-[var(--error)]">{fieldError}</p>}
                </div>

                {sqQuestions.map((qid) => (
                  <div key={qid}>
                    <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1">
                      {questionLabels[qid] || qid}
                    </label>
                    <input
                      type="text"
                      value={sqAnswers[qid] || ''}
                      onChange={(e) => setSqAnswers((prev) => ({ ...prev, [qid]: e.target.value }))}
                      className={inputClassName}
                      disabled={status === 'loading'}
                    />
                  </div>
                ))}

                <div>
                  <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1">
                    Nuova password
                  </label>
                  <input
                    type="password"
                    value={sqNewPassword}
                    onChange={(e) => setSqNewPassword(e.target.value)}
                    className={inputClassName}
                    autoComplete="new-password"
                    disabled={status === 'loading'}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1">
                    Conferma password
                  </label>
                  <input
                    type="password"
                    value={sqConfirmPassword}
                    onChange={(e) => setSqConfirmPassword(e.target.value)}
                    className={inputClassName}
                    autoComplete="new-password"
                    disabled={status === 'loading'}
                  />
                </div>

                <button
                  type="submit"
                  disabled={status === 'loading'}
                  className={`w-full flex justify-center py-3 px-4 border border-transparent text-sm font-bold rounded-[var(--radius-md)] text-white shadow-[var(--shadow-sm)] transition-all duration-200 ${status === 'loading' ? 'bg-[var(--accent-soft)] cursor-not-allowed' : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)]'} focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[var(--accent-soft)]`}
                >
                  {status === 'loading' ? t('auth.forgot.sending') : 'Recupera account'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSqStep('email');
                    setSqChallengeToken('');
                    setSqQuestions([]);
                    setSqAnswers({});
                    setSqNewPassword('');
                    setSqConfirmPassword('');
                    setErrorMessage('');
                    setStatus('idle');
                  }}
                  className="w-full py-2 px-4 bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] font-medium rounded-[var(--radius-md)] transition-colors border border-[var(--border-subtle)]"
                >
                  Indietro
                </button>
              </form>
            ) : (
              <form onSubmit={onSubmit} className="space-y-4" noValidate>
                <div>
                  <input
                    type="email"
                    name="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    onKeyDown={handleEnterToSubmit}
                    className={`${inputClassName} ${fieldError ? 'border-[var(--error)]' : ''}`}
                    placeholder={t('auth.emailPlaceholder') || t('auth.email')}
                    aria-label={t('auth.email')}
                    autoComplete="email"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    disabled={status === 'loading'}
                  />
                  {fieldError && <p className="mt-1 text-sm text-[var(--error)]">{fieldError}</p>}
                </div>

                <button
                  type="submit"
                  disabled={status === 'loading'}
                  className={`w-full flex justify-center py-3 px-4 border border-transparent text-sm font-bold rounded-[var(--radius-md)] text-white shadow-[var(--shadow-sm)] transition-all duration-200 ${status === 'loading' ? 'bg-[var(--accent-soft)] cursor-not-allowed' : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)]'} focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[var(--accent-soft)]`}
                >
                  {status === 'loading'
                    ? t('auth.forgot.sending')
                    : mode === 'securityQuestions'
                      ? 'Continua'
                      : t('auth.forgot.sendLink')}
                </button>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default ForgotPasswordModal;

ForgotPasswordModal.propTypes = {
  isOpen: PropTypes.bool,
  onClose: PropTypes.func,
};
