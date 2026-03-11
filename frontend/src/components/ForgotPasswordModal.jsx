import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { forgotPassword } from '../api/authApi';
import PropTypes from 'prop-types';

const ForgotPasswordModal = ({ isOpen, onClose }) => {
    const { register, handleSubmit, formState: { errors }, reset } = useForm();
    const [status, setStatus] = useState('idle'); // idle, loading, success, error
    const [errorMessage, setErrorMessage] = useState('');

    if (!isOpen) return null;

    const onSubmit = async (data) => {
        setStatus('loading');
        setErrorMessage('');
        try {
            await forgotPassword(data.email);
            setStatus('success');
            reset();
        } catch (error) {
            setStatus('error');
            setErrorMessage(error.response?.data?.message || 'Si è verificato un errore. Riprova più tardi.');
        }
    };

    const handleClose = () => {
        setStatus('idle');
        setErrorMessage('');
        reset();
        onClose();
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm transition-opacity duration-300">
            <div className="relative w-full max-w-sm bg-[var(--bg-card)] rounded-[var(--radius-lg)] shadow-xl border border-[var(--border-subtle)] p-6 animate-in fade-in zoom-in duration-200">
                
                {/* Close Button */}
                <button 
                    onClick={handleClose}
                    className="absolute top-4 right-4 text-[var(--text-secondary)] hover:text-[var(--text-primary)] focus:outline-none transition-colors"
                    aria-label="Chiudi"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                </button>

                <h3 className="text-xl font-bold text-[var(--text-primary)] mb-2">Recupera Password</h3>
                
                {status === 'success' ? (
                    <div className="text-center py-4">
                        <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-[var(--success-soft)] mb-4">
                            <svg className="h-6 w-6 text-[var(--success)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                            </svg>
                        </div>
                        <p className="text-[var(--text-primary)] mb-6 font-medium">
                            Controlla la tua email per il link di recupero.
                        </p>
                        <button
                            onClick={handleClose}
                            className="w-full py-2 px-4 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white font-medium rounded-[var(--radius-md)] transition-colors shadow-sm"
                        >
                            Chiudi
                        </button>
                    </div>
                ) : (
                    <>
                        <p className="text-sm text-[var(--text-secondary)] mb-6 leading-relaxed">
                            Inserisci la tua email e ti invieremo un link per reimpostare la password.
                        </p>

                        {status === 'error' && (
                            <div className="bg-[var(--error-soft)] border-l-4 border-[var(--error)] text-[var(--error)] px-4 py-3 rounded-r-[var(--radius-md)] mb-4 text-sm flex items-start">
                                <svg className="h-5 w-5 mr-2 flex-shrink-0" viewBox="0 0 20 20" fill="currentColor">
                                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                                </svg>
                                <span>{errorMessage}</span>
                            </div>
                        )}

                        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
                            <div>
                                <label htmlFor="reset-email" className="block text-sm font-medium text-[var(--text-secondary)] mb-1">
                                    Indirizzo email
                                </label>
                                <input
                                    id="reset-email"
                                    type="email"
                                    autoComplete="email"
                                    className={`appearance-none block w-full px-3 py-3 border ${errors.email ? 'border-[var(--error)]' : 'border-[var(--border-subtle)]'} bg-[var(--bg-elevated)] placeholder-[var(--text-secondary)] text-[var(--text-primary)] rounded-[var(--radius-md)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] sm:text-sm transition-colors duration-200`}
                                    placeholder="tuo@email.com"
                                    {...register("email", { 
                                        required: "L'email è richiesta",
                                        pattern: {
                                            value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                                            message: "Indirizzo email non valido"
                                        }
                                    })}
                                />
                                {errors.email && <p className="mt-1 text-sm text-[var(--error)]">{errors.email.message}</p>}
                            </div>

                            <button
                                type="submit"
                                disabled={status === 'loading'}
                                className={`w-full flex justify-center py-3 px-4 border border-transparent text-sm font-bold rounded-[var(--radius-md)] text-white shadow-[var(--shadow-sm)] transition-all duration-200 ${status === 'loading' ? 'bg-[var(--accent-soft)] cursor-not-allowed' : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)]'} focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[var(--accent-soft)]`}
                            >
                                {status === 'loading' ? (
                                    <span className="flex items-center">
                                        <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                        </svg>
                                        Invio in corso...
                                    </span>
                                ) : 'Invia link di recupero'}
                            </button>
                        </form>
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
