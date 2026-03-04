import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import * as authApi from '../api/authApi';
import { loginUser, resetAuthStatus } from '../redux/userSlice';
import { countries } from '../data/countries';

const getPasswordStrength = (pwd) => {
    if (!pwd || pwd.length < 6) return { level: 0, label: '', color: '' };
    let score = 0;
    if (pwd.length >= 8) score++;
    if (/[A-Z]/.test(pwd)) score++;
    if (/[0-9]/.test(pwd)) score++;
    if (/[^a-zA-Z0-9]/.test(pwd)) score++;
    if (score <= 1) return { level: 1, label: 'Debole', color: 'var(--error)' };
    if (score <= 2) return { level: 2, label: 'Media', color: 'var(--warning)' };
    return { level: 3, label: 'Forte', color: 'var(--success)' };
};

const Signup = () => {
    const { register, handleSubmit, formState: { errors }, watch, setError } = useForm();
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const { currentUser, authStatus } = useSelector((state) => state.user);
    const [signupError, setSignupError] = useState(null);
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    // Redirect if already logged in
    useEffect(() => {
        if (currentUser) {
            navigate('/', { replace: true });
        }
    }, [currentUser, navigate]);

    // Cleanup auth status on unmount
    useEffect(() => {
        return () => {
            dispatch(resetAuthStatus());
            setSignupError(null);
        };
    }, [dispatch]);

    const onSubmit = async (data) => {
        setSignupError(null);
        try {
            // First signup
            await authApi.signup({
                username: data.username,
                email: data.email,
                password: data.password,
                name: data.name,
                surname: data.surname,
                age: Number(data.age),
                sex: data.sex,
                country: data.country,
                bio: data.bio,
                profession: data.profession
            });
            
            // Then login automatically
            dispatch(loginUser({
                email: data.email,
                password: data.password
            }));
        } catch (error) {
            console.error("Signup failed", error);
            const apiError = error.response?.data;
            if (apiError?.field) {
                // Posiziona errore direttamente sul campo specifico
                setError(apiError.field, {
                    type: 'server',
                    message: apiError.message
                });
            } else {
                // Errore generico → banner globale
                setSignupError(apiError?.message || "Registrazione fallita. Riprova.");
            }
        }
    };

    const password = watch("password");
    const strength = getPasswordStrength(password);

    return (
        <>
            <div className="flex justify-center mb-6">
                <span className="text-3xl font-extrabold tracking-wider text-[var(--accent)]">VYBE</span>
            </div>

            <div>
                <h2 className="mt-6 text-center text-3xl font-extrabold text-[var(--text-primary)]">
                    Crea il tuo account
                </h2>
                <p className="mt-2 text-center text-sm text-[var(--text-secondary)]">
                    Oppure{' '}
                    <Link to="/login" className="font-medium text-[var(--accent)] hover:text-[var(--accent-hover)]">
                        accedi a un account esistente
                    </Link>
                </p>
            </div>
            
            {signupError && (
                <div className="bg-[var(--error-soft)] border-l-4 border-[var(--error)] p-4 mb-4 mt-4 rounded-r-[var(--radius-md)]">
                    <div className="flex">
                        <div className="flex-shrink-0">
                            <svg className="h-5 w-5 text-[var(--error)]" viewBox="0 0 20 20" fill="currentColor">
                                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                            </svg>
                        </div>
                        <div className="ml-3">
                            <p className="text-sm text-[var(--error)]">
                                {signupError}
                            </p>
                        </div>
                    </div>
                </div>
            )}

            {authStatus === 'failed' && !signupError && (
                <div className="bg-[var(--error-soft)] border-l-4 border-[var(--error)] p-4 mb-4 mt-4 rounded-r-[var(--radius-md)]">
                    <div className="flex">
                        <div className="flex-shrink-0">
                            <svg className="h-5 w-5 text-[var(--error)]" viewBox="0 0 20 20" fill="currentColor">
                                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                            </svg>
                        </div>
                        <div className="ml-3">
                            <p className="text-sm text-[var(--error)]">
                                Registrazione fallita. Riprova.
                            </p>
                        </div>
                    </div>
                </div>
            )}

            <form className="mt-8 space-y-6" onSubmit={handleSubmit(onSubmit)} noValidate>
                    <div className="space-y-4">
                        {/* Dati Account */}
                        <div>
                            <label htmlFor="username" className="block text-sm font-medium text-[var(--text-secondary)] mb-1">Nome utente</label>
                            <input
                                id="username"
                                type="text"
                                required
                                className={`appearance-none block w-full px-3 py-3 border ${errors.username ? 'border-[var(--error)]' : 'border-[var(--border-subtle)]'} bg-[var(--bg-elevated)] placeholder-[var(--text-secondary)] text-[var(--text-primary)] rounded-[var(--radius-md)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] sm:text-sm shadow-sm transition-colors duration-200`}
                                placeholder="Nome utente"
                                {...register("username", { 
                                    required: "Il nome utente è obbligatorio",
                                    minLength: { value: 3, message: "Minimo 3 caratteri" },
                                    maxLength: { value: 20, message: "Massimo 20 caratteri" },
                                    pattern: {
                                        value: /^[a-zA-Z0-9_]+$/,
                                        message: "Solo lettere, numeri e underscore (_)"
                                    }
                                })}
                            />
                            {errors.username && <p className="mt-1 text-sm text-[var(--error)]">{errors.username.message}</p>}
                        </div>
                        
                        <div>
                            <label htmlFor="email" className="block text-sm font-medium text-[var(--text-secondary)] mb-1">Indirizzo email</label>
                            <input
                                id="email"
                                type="email"
                                autoComplete="email"
                                required
                                className={`appearance-none block w-full px-3 py-3 border ${errors.email ? 'border-[var(--error)]' : 'border-[var(--border-subtle)]'} bg-[var(--bg-elevated)] placeholder-[var(--text-secondary)] text-[var(--text-primary)] rounded-[var(--radius-md)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] sm:text-sm shadow-sm transition-colors duration-200`}
                                placeholder="Indirizzo email"
                                {...register("email", { 
                                    required: "L'email è obbligatoria",
                                    pattern: {
                                        value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                                        message: "Indirizzo email non valido"
                                    }
                                })}
                            />
                            {errors.email && <p className="mt-1 text-sm text-[var(--error)]">{errors.email.message}</p>}
                        </div>

                        <div>
                            <label htmlFor="password" className="block text-sm font-medium text-[var(--text-secondary)] mb-1">Password</label>
                            <div className="relative">
                                <input
                                    id="password"
                                    type={showPassword ? 'text' : 'password'}
                                    autoComplete="new-password"
                                    required
                                    className={`appearance-none block w-full px-3 py-3 border ${errors.password ? 'border-[var(--error)]' : 'border-[var(--border-subtle)]'} bg-[var(--bg-elevated)] placeholder-[var(--text-secondary)] text-[var(--text-primary)] rounded-[var(--radius-md)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] sm:text-sm shadow-sm transition-colors duration-200 pr-10`}
                                    placeholder="Password"
                                    {...register("password", { 
                                        required: "La password è obbligatoria",
                                        minLength: { value: 8, message: "Minimo 8 caratteri" },
                                        pattern: {
                                            value: /^(?=.*[A-Z])(?=.*\d)/,
                                            message: "Deve contenere almeno una maiuscola e un numero"
                                        }
                                    })}
                                />
                                <button 
                                    type="button" 
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors"
                                    tabIndex={-1}
                                >
                                    {showPassword ? (
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 4.411m0 0L21 21" />
                                        </svg>
                                    ) : (
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                        </svg>
                                    )}
                                </button>
                            </div>
                            
                            {/* Password Strength Indicator */}
                            {password && (
                                <div className="mt-2">
                                    <div className="flex items-center space-x-1 mb-1">
                                        <div className={`h-1 flex-1 rounded-full ${strength.level >= 1 ? `bg-[${strength.color}]` : 'bg-[var(--bg-hover)]'}`} style={{ backgroundColor: strength.level >= 1 ? strength.color : 'var(--bg-hover)' }}></div>
                                        <div className={`h-1 flex-1 rounded-full ${strength.level >= 2 ? `bg-[${strength.color}]` : 'bg-[var(--bg-hover)]'}`} style={{ backgroundColor: strength.level >= 2 ? strength.color : 'var(--bg-hover)' }}></div>
                                        <div className={`h-1 flex-1 rounded-full ${strength.level >= 3 ? `bg-[${strength.color}]` : 'bg-[var(--bg-hover)]'}`} style={{ backgroundColor: strength.level >= 3 ? strength.color : 'var(--bg-hover)' }}></div>
                                    </div>
                                    <p className="text-xs text-right" style={{ color: strength.color }}>{strength.label}</p>
                                </div>
                            )}
                            {errors.password && <p className="mt-1 text-sm text-[var(--error)]">{errors.password.message}</p>}
                        </div>

                        <div>
                            <label htmlFor="confirmPassword" className="block text-sm font-medium text-[var(--text-secondary)] mb-1">Conferma password</label>
                            <div className="relative">
                                <input
                                    id="confirmPassword"
                                    type={showConfirmPassword ? 'text' : 'password'}
                                    autoComplete="new-password"
                                    required
                                    className={`appearance-none block w-full px-3 py-3 border ${errors.confirmPassword ? 'border-[var(--error)]' : 'border-[var(--border-subtle)]'} bg-[var(--bg-elevated)] placeholder-[var(--text-secondary)] text-[var(--text-primary)] rounded-[var(--radius-md)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] sm:text-sm shadow-sm transition-colors duration-200 pr-10`}
                                    placeholder="Conferma password"
                                    {...register("confirmPassword", { 
                                        required: "Conferma la password",
                                        validate: value => value === password || "Le password non coincidono"
                                    })}
                                />
                                <button 
                                    type="button" 
                                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors"
                                    tabIndex={-1}
                                >
                                    {showConfirmPassword ? (
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 4.411m0 0L21 21" />
                                        </svg>
                                    ) : (
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                        </svg>
                                    )}
                                </button>
                            </div>
                            {errors.confirmPassword && <p className="mt-1 text-sm text-[var(--error)]">{errors.confirmPassword.message}</p>}
                        </div>

                        {/* Dati Personali - Sezione Divisa */}
                        <div className="pt-4 border-t border-[var(--border-subtle)]">
                            <h3 className="text-lg font-medium text-[var(--text-primary)] mb-4">Dati Personali</h3>
                            
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label htmlFor="name" className="block text-sm font-medium text-[var(--text-secondary)] mb-1">Nome</label>
                                    <input
                                        id="name"
                                        type="text"
                                        className={`appearance-none block w-full px-3 py-3 border ${errors.name ? 'border-[var(--error)]' : 'border-[var(--border-subtle)]'} bg-[var(--bg-elevated)] placeholder-[var(--text-secondary)] text-[var(--text-primary)] rounded-[var(--radius-md)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] sm:text-sm shadow-sm transition-colors duration-200`}
                                        placeholder="Nome"
                                        {...register("name", { 
                                            required: "Il nome è obbligatorio",
                                            pattern: {
                                                value: /^[a-zA-Z\s]{2,}$/,
                                                message: "Minimo 2 caratteri, solo lettere e spazi"
                                            }
                                        })}
                                    />
                                    {errors.name && <p className="mt-1 text-sm text-[var(--error)]">{errors.name.message}</p>}
                                </div>

                                <div>
                                    <label htmlFor="surname" className="block text-sm font-medium text-[var(--text-secondary)] mb-1">Cognome</label>
                                    <input
                                        id="surname"
                                        type="text"
                                        className={`appearance-none block w-full px-3 py-3 border ${errors.surname ? 'border-[var(--error)]' : 'border-[var(--border-subtle)]'} bg-[var(--bg-elevated)] placeholder-[var(--text-secondary)] text-[var(--text-primary)] rounded-[var(--radius-md)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] sm:text-sm shadow-sm transition-colors duration-200`}
                                        placeholder="Cognome"
                                        {...register("surname", { 
                                            required: "Il cognome è obbligatorio",
                                            pattern: {
                                                value: /^[a-zA-Z\s]{2,}$/,
                                                message: "Minimo 2 caratteri, solo lettere e spazi"
                                            }
                                        })}
                                    />
                                    {errors.surname && <p className="mt-1 text-sm text-[var(--error)]">{errors.surname.message}</p>}
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4 mt-4">
                                <div>
                                    <label htmlFor="age" className="block text-sm font-medium text-[var(--text-secondary)] mb-1">Età</label>
                                    <input
                                        id="age"
                                        type="number"
                                        className={`appearance-none block w-full px-3 py-3 border ${errors.age ? 'border-[var(--error)]' : 'border-[var(--border-subtle)]'} bg-[var(--bg-elevated)] placeholder-[var(--text-secondary)] text-[var(--text-primary)] rounded-[var(--radius-md)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] sm:text-sm shadow-sm transition-colors duration-200`}
                                        placeholder="Età"
                                        {...register("age", { 
                                            required: "L'età è obbligatoria",
                                            min: { value: 16, message: "Devi avere almeno 16 anni" },
                                            max: { value: 120, message: "Età non valida" }
                                        })}
                                    />
                                    {errors.age && <p className="mt-1 text-sm text-[var(--error)]">{errors.age.message}</p>}
                                </div>

                                <div>
                                    <label htmlFor="sex" className="block text-sm font-medium text-[var(--text-secondary)] mb-1">Sesso</label>
                                    <select
                                        id="sex"
                                        className={`appearance-none block w-full px-3 py-3 border ${errors.sex ? 'border-[var(--error)]' : 'border-[var(--border-subtle)]'} bg-[var(--bg-elevated)] text-[var(--text-primary)] rounded-[var(--radius-md)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] sm:text-sm shadow-sm transition-colors duration-200`}
                                        {...register("sex", { 
                                            required: "Il sesso è obbligatorio"
                                        })}
                                    >
                                        <option value="">Seleziona</option>
                                        <option value="M">Maschile</option>
                                        <option value="F">Femminile</option>
                                        <option value="O">Altro</option>
                                    </select>
                                    {errors.sex && <p className="mt-1 text-sm text-[var(--error)]">{errors.sex.message}</p>}
                                </div>
                            </div>

                            <div className="mt-4">
                                <label htmlFor="country" className="block text-sm font-medium text-[var(--text-secondary)] mb-1">Nazione</label>
                                <select
                                    id="country"
                                    className={`appearance-none block w-full px-3 py-3 border ${errors.country ? 'border-[var(--error)]' : 'border-[var(--border-subtle)]'} bg-[var(--bg-elevated)] text-[var(--text-primary)] rounded-[var(--radius-md)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] sm:text-sm shadow-sm transition-colors duration-200`}
                                    {...register("country", { 
                                        required: "La nazione è obbligatoria"
                                    })}
                                >
                                    <option value="">Seleziona nazione</option>
                                    {countries.map((country) => (
                                        <option key={country.code} value={country.code}>
                                            {country.name}
                                        </option>
                                    ))}
                                </select>
                                {errors.country && <p className="mt-1 text-sm text-[var(--error)]">{errors.country.message}</p>}
                            </div>

                            <div className="mt-4">
                                <label htmlFor="profession" className="block text-sm font-medium text-[var(--text-secondary)] mb-1">Professione <span className="text-[var(--text-muted)] text-xs font-normal">(Opzionale)</span></label>
                                <input
                                    id="profession"
                                    type="text"
                                    className={`appearance-none block w-full px-3 py-3 border ${errors.profession ? 'border-[var(--error)]' : 'border-[var(--border-subtle)]'} bg-[var(--bg-elevated)] placeholder-[var(--text-secondary)] text-[var(--text-primary)] rounded-[var(--radius-md)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] sm:text-sm shadow-sm transition-colors duration-200`}
                                    placeholder="Es. Sviluppatore Web"
                                    {...register("profession")}
                                    />
                            </div>

                            <div className="mt-4">
                                <label htmlFor="bio" className="block text-sm font-medium text-[var(--text-secondary)] mb-1">Bio <span className="text-[var(--text-muted)] text-xs font-normal">(Opzionale)</span></label>
                                <textarea
                                    id="bio"
                                    rows="3"
                                    className={`appearance-none block w-full px-3 py-3 border ${errors.bio ? 'border-[var(--error)]' : 'border-[var(--border-subtle)]'} bg-[var(--bg-elevated)] placeholder-[var(--text-secondary)] text-[var(--text-primary)] rounded-[var(--radius-md)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] sm:text-sm shadow-sm transition-colors duration-200 resize-none`}
                                    placeholder="Raccontaci qualcosa di te..."
                                    {...register("bio", {
                                        maxLength: { value: 150, message: "Massimo 150 caratteri" }
                                    })}
                                ></textarea>
                                {errors.bio && <p className="mt-1 text-sm text-[var(--error)]">{errors.bio.message}</p>}
                            </div>
                        </div>

                        <div className="flex items-start gap-3">
                            <input
                                id="acceptTerms"
                                type="checkbox"
                                className="mt-0.5 h-4 w-4 text-[var(--accent)] focus:ring-[var(--accent-soft)] border-[var(--border-subtle)] rounded"
                                {...register("acceptTerms", { required: "Devi accettare i termini per continuare" })}
                            />
                            <label htmlFor="acceptTerms" className="text-sm text-[var(--text-secondary)] leading-relaxed">
                                Accetto i{' '}
                                <Link to="/terms" className="font-medium text-[var(--accent)] hover:text-[var(--accent-hover)]" target="_blank">
                                    Termini e Condizioni
                                </Link>{' '}e la{' '}
                                <Link to="/privacy" className="font-medium text-[var(--accent)] hover:text-[var(--accent-hover)]" target="_blank">
                                    Privacy Policy
                                </Link>{' '}di VYBE.
                            </label>
                        </div>
                        {errors.acceptTerms && <p className="mt-1 text-sm text-[var(--error)]">{errors.acceptTerms.message}</p>}
                    </div>

                    <div>
                        <button
                            type="submit"
                            disabled={authStatus === 'loading'}
                            className={`group relative w-full flex justify-center py-3 px-4 border border-transparent text-sm font-bold rounded-[var(--radius-md)] text-white shadow-[var(--shadow-sm)] transition-all duration-200 ${authStatus === 'loading' ? 'bg-[var(--accent-soft)]' : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)]'} focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[var(--accent-soft)]`}
                        >
                            {authStatus === 'loading' ? (
                                <span className="absolute left-0 inset-y-0 flex items-center pl-3">
                                    <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                    </svg>
                                </span>
                            ) : null}
                            {authStatus === 'loading' ? 'Registrazione in corso...' : 'Crea account'}
                        </button>
                    </div>
            </form>
        </>
    );
};

export default Signup;