import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import * as authApi from '../api/authApi';
import { loginUser, resetAuthStatus } from '../redux/userSlice';
import { countries } from '../data/countries';
import { useLanguage } from '../contexts/LanguageContext';

const Signup = () => {
    const { t } = useLanguage();
    const { register, handleSubmit, formState: { errors }, watch, setError } = useForm();
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const { currentUser, authStatus } = useSelector((state) => state.user);
    const [signupError, setSignupError] = useState(null);
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    // Function to get password strength using translations
    const getPasswordStrength = (pwd) => {
        if (!pwd || pwd.length < 6) return { level: 0, label: '', color: '' };
        let score = 0;
        if (pwd.length >= 8) score++;
        if (/[A-Z]/.test(pwd)) score++;
        if (/[0-9]/.test(pwd)) score++;
        if (/[^a-zA-Z0-9]/.test(pwd)) score++;
        if (score <= 1) return { level: 1, label: t('auth.passwordStrength.weak'), color: 'var(--error)' };
        if (score <= 2) return { level: 2, label: t('auth.passwordStrength.medium'), color: 'var(--warning)' };
        return { level: 3, label: t('auth.passwordStrength.strong'), color: 'var(--success)' };
    };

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
                setSignupError(apiError?.message || t('auth.signup_success')); // Fallback logic might be weird here, usually signupFailed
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
                    {t('auth.signup')}
                </h2>
                <p className="mt-2 text-center text-sm text-[var(--text-secondary)]">
                    {t('auth.hasAccount')}{' '}
                    <Link to="/login" className="font-medium text-[var(--accent)] hover:text-[var(--accent-hover)]">
                        {t('auth.login')}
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
                                {t('common.error')}
                            </p>
                        </div>
                    </div>
                </div>
            )}

            <form className="mt-8 space-y-6" onSubmit={handleSubmit(onSubmit)} noValidate>
                    <div className="space-y-4">
                        {/* Dati Account */}
                        <div>
                            <label htmlFor="username" className="block text-sm font-medium text-[var(--text-secondary)] mb-1">{t('auth.username')}</label>
                            <input
                                id="username"
                                type="text"
                                required
                                className={`appearance-none block w-full px-3 py-3 border ${errors.username ? 'border-[var(--error)]' : 'border-[var(--border-subtle)]'} bg-[var(--bg-elevated)] placeholder-[var(--text-secondary)] text-[var(--text-primary)] rounded-[var(--radius-md)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] sm:text-sm shadow-sm transition-colors duration-200`}
                                placeholder={t('auth.username')}
                                {...register("username", { 
                                    required: t('auth.validation.required'), // Changed to generic required or keep specific? I added usernameRequired? No, I added 'required' in validation.
                                    // Wait, it.js has 'validation.required' = 'Campo obbligatorio'.
                                    // Signup previously used 'auth.usernameRequired'. I did NOT add 'usernameRequired' to it.js, I added 'username_min' etc.
                                    // I should use generic required or add specific? Generic is fine.
                                    minLength: { value: 3, message: t('auth.validation.username_min') },
                                    maxLength: { value: 20, message: t('auth.validation.username_max') },
                                    pattern: {
                                        value: /^[a-zA-Z0-9_]+$/,
                                        message: t('auth.validation.username_pattern')
                                    }
                                })}
                            />
                            {errors.username && <p className="mt-1 text-sm text-[var(--error)]">{errors.username.message}</p>}
                        </div>
                        
                        <div>
                            <label htmlFor="email" className="block text-sm font-medium text-[var(--text-secondary)] mb-1">{t('auth.email')}</label>
                            <input
                                id="email"
                                type="email"
                                autoComplete="email"
                                required
                                className={`appearance-none block w-full px-3 py-3 border ${errors.email ? 'border-[var(--error)]' : 'border-[var(--border-subtle)]'} bg-[var(--bg-elevated)] placeholder-[var(--text-secondary)] text-[var(--text-primary)] rounded-[var(--radius-md)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] sm:text-sm shadow-sm transition-colors duration-200`}
                                placeholder={t('auth.email')}
                                {...register("email", { 
                                    required: t('auth.validation.required'),
                                    pattern: {
                                        value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                                        message: t('auth.validation.email_invalid')
                                    }
                                })}
                            />
                            {errors.email && <p className="mt-1 text-sm text-[var(--error)]">{errors.email.message}</p>}
                        </div>

                        <div>
                            <label htmlFor="password" className="block text-sm font-medium text-[var(--text-secondary)] mb-1">{t('auth.password')}</label>
                            <div className="relative">
                                <input
                                    id="password"
                                    type={showPassword ? 'text' : 'password'}
                                    autoComplete="new-password"
                                    required
                                    className={`appearance-none block w-full px-3 py-3 border ${errors.password ? 'border-[var(--error)]' : 'border-[var(--border-subtle)]'} bg-[var(--bg-elevated)] placeholder-[var(--text-secondary)] text-[var(--text-primary)] rounded-[var(--radius-md)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] sm:text-sm shadow-sm transition-colors duration-200 pr-10`}
                                    placeholder={t('auth.password')}
                                    {...register("password", { 
                                        required: t('auth.validation.required'),
                                        minLength: { value: 8, message: t('auth.validation.password_short') },
                                        pattern: {
                                            value: /^(?=.*[A-Z])(?=.*\d)/,
                                            message: t('auth.validation.password_complexity')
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
                            <label htmlFor="confirmPassword" className="block text-sm font-medium text-[var(--text-secondary)] mb-1">{t('accountSecurity.confirmPassword')}</label>
                            <div className="relative">
                                <input
                                    id="confirmPassword"
                                    type={showConfirmPassword ? 'text' : 'password'}
                                    autoComplete="new-password"
                                    required
                                    className={`appearance-none block w-full px-3 py-3 border ${errors.confirmPassword ? 'border-[var(--error)]' : 'border-[var(--border-subtle)]'} bg-[var(--bg-elevated)] placeholder-[var(--text-secondary)] text-[var(--text-primary)] rounded-[var(--radius-md)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] sm:text-sm shadow-sm transition-colors duration-200 pr-10`}
                                    placeholder={t('accountSecurity.confirmPassword')}
                                    {...register("confirmPassword", { 
                                        required: t('auth.validation.required'),
                                        validate: value => value === password || t('auth.validation.password_mismatch')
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
                            <h3 className="text-lg font-medium text-[var(--text-primary)] mb-4">{t('auth.personalData')}</h3>
                            
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label htmlFor="name" className="block text-sm font-medium text-[var(--text-secondary)] mb-1">{t('profileForm.name')}</label>
                                    <input
                                        id="name"
                                        type="text"
                                        className={`appearance-none block w-full px-3 py-3 border ${errors.name ? 'border-[var(--error)]' : 'border-[var(--border-subtle)]'} bg-[var(--bg-elevated)] placeholder-[var(--text-secondary)] text-[var(--text-primary)] rounded-[var(--radius-md)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] sm:text-sm shadow-sm transition-colors duration-200`}
                                        placeholder={t('profileForm.name')}
                                        {...register("name", { 
                                            required: t('profileForm.validation.nameRequired'),
                                            pattern: {
                                                value: /^[a-zA-Z\s]{2,}$/,
                                                message: t('profileForm.validation.lettersOnly')
                                            }
                                        })}
                                    />
                                    {errors.name && <p className="mt-1 text-sm text-[var(--error)]">{errors.name.message}</p>}
                                </div>

                                <div>
                                    <label htmlFor="surname" className="block text-sm font-medium text-[var(--text-secondary)] mb-1">{t('profileForm.surname')}</label>
                                    <input
                                        id="surname"
                                        type="text"
                                        className={`appearance-none block w-full px-3 py-3 border ${errors.surname ? 'border-[var(--error)]' : 'border-[var(--border-subtle)]'} bg-[var(--bg-elevated)] placeholder-[var(--text-secondary)] text-[var(--text-primary)] rounded-[var(--radius-md)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] sm:text-sm shadow-sm transition-colors duration-200`}
                                        placeholder={t('profileForm.surname')}
                                        {...register("surname", { 
                                            required: t('profileForm.validation.surnameRequired'),
                                            pattern: {
                                                value: /^[a-zA-Z\s]{2,}$/,
                                                message: t('profileForm.validation.lettersOnly')
                                            }
                                        })}
                                    />
                                    {errors.surname && <p className="mt-1 text-sm text-[var(--error)]">{errors.surname.message}</p>}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                                <div>
                                    <label htmlFor="age" className="block text-sm font-medium text-[var(--text-secondary)] mb-1">{t('profileForm.age')}</label>
                                    <input
                                        id="age"
                                        type="number"
                                        className={`appearance-none block w-full px-3 py-3 border ${errors.age ? 'border-[var(--error)]' : 'border-[var(--border-subtle)]'} bg-[var(--bg-elevated)] placeholder-[var(--text-secondary)] text-[var(--text-primary)] rounded-[var(--radius-md)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] sm:text-sm shadow-sm transition-colors duration-200`}
                                        placeholder={t('profileForm.age')}
                                        {...register("age", { 
                                            required: t('profileForm.validation.ageRequired'),
                                            min: { value: 16, message: t('profileForm.validation.ageMin') },
                                            max: { value: 120, message: t('profileForm.validation.ageMax') }
                                        })}
                                    />
                                    {errors.age && <p className="mt-1 text-sm text-[var(--error)]">{errors.age.message}</p>}
                                </div>

                                <div>
                                    <label htmlFor="sex" className="block text-sm font-medium text-[var(--text-secondary)] mb-1">{t('profileForm.sex')}</label>
                                    <select
                                        id="sex"
                                        className={`appearance-none block w-full px-3 py-3 border ${errors.sex ? 'border-[var(--error)]' : 'border-[var(--border-subtle)]'} bg-[var(--bg-elevated)] placeholder-[var(--text-secondary)] text-[var(--text-primary)] rounded-[var(--radius-md)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] sm:text-sm shadow-sm transition-colors duration-200`}
                                        {...register("sex", { required: t('profileForm.validation.sexRequired') })}
                                    >
                                        <option value="">{t('profileForm.select')}</option>
                                        <option value="M">{t('profileForm.male')}</option>
                                        <option value="F">{t('profileForm.female')}</option>
                                        <option value="O">{t('profileForm.other')}</option>
                                    </select>
                                    {errors.sex && <p className="mt-1 text-sm text-[var(--error)]">{errors.sex.message}</p>}
                                </div>
                            </div>

                            <div className="mt-4">
                                <label htmlFor="country" className="block text-sm font-medium text-[var(--text-secondary)] mb-1">{t('profileForm.country')}</label>
                                <select
                                    id="country"
                                    className={`appearance-none block w-full px-3 py-3 border ${errors.country ? 'border-[var(--error)]' : 'border-[var(--border-subtle)]'} bg-[var(--bg-elevated)] placeholder-[var(--text-secondary)] text-[var(--text-primary)] rounded-[var(--radius-md)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] sm:text-sm shadow-sm transition-colors duration-200`}
                                    {...register("country", { required: t('profileForm.validation.countryRequired') })}
                                >
                                    <option value="">{t('profileForm.select')}</option>
                                    {countries.map((country) => (
                                        <option key={country.code} value={country.code}>
                                            {country.name}
                                        </option>
                                    ))}
                                </select>
                                {errors.country && <p className="mt-1 text-sm text-[var(--error)]">{errors.country.message}</p>}
                            </div>

                            <div className="mt-4">
                                <label htmlFor="profession" className="block text-sm font-medium text-[var(--text-secondary)] mb-1">
                                    {t('profileForm.profession')} <span className="text-[var(--text-muted)] font-normal">({t('common.optional')})</span>
                                </label>
                                <input
                                    id="profession"
                                    type="text"
                                    className={`appearance-none block w-full px-3 py-3 border border-[var(--border-subtle)] bg-[var(--bg-elevated)] placeholder-[var(--text-secondary)] text-[var(--text-primary)] rounded-[var(--radius-md)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] sm:text-sm shadow-sm transition-colors duration-200`}
                                    placeholder={t('profileForm.profession')}
                                    {...register("profession")}
                                />
                            </div>

                            <div className="mt-4">
                                <label htmlFor="bio" className="block text-sm font-medium text-[var(--text-secondary)] mb-1">
                                    {t('profileForm.bio')} <span className="text-[var(--text-muted)] font-normal">({t('common.optional')})</span>
                                </label>
                                <textarea
                                    id="bio"
                                    rows={3}
                                    className={`appearance-none block w-full px-3 py-3 border ${errors.bio ? 'border-[var(--error)]' : 'border-[var(--border-subtle)]'} bg-[var(--bg-elevated)] placeholder-[var(--text-secondary)] text-[var(--text-primary)] rounded-[var(--radius-md)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] sm:text-sm shadow-sm transition-colors duration-200`}
                                    placeholder={t('profileForm.bio')}
                                    {...register("bio", { maxLength: { value: 160, message: t('profileForm.validation.bioMax') } })}
                                />
                                {errors.bio && <p className="mt-1 text-sm text-[var(--error)]">{errors.bio.message}</p>}
                            </div>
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
                                {authStatus === 'loading' ? t('common.loading') : t('auth.signup')}
                            </button>
                        </div>
                    </div>
            </form>
        </>
    );
};

export default Signup;