import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { loginUser, resetAuthStatus, setCurrentUser } from '../redux/userSlice';
import ForgotPasswordModal from '../components/ForgotPasswordModal';
import { useLanguage } from '../contexts/LanguageContext';

const Login = () => {
    const { t } = useLanguage();
    const { register, handleSubmit, formState: { errors } } = useForm();
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const location = useLocation();
    const { currentUser, authStatus, authError } = useSelector((state) => state.user);
    
    const [passwordVisible, setPasswordVisible] = useState(false);
    const [showForgotModal, setShowForgotModal] = useState(false);
    
    const isDev = import.meta.env.DEV;

    // Redirect if already logged in
    useEffect(() => {
        if (currentUser) {
            const from = location.state?.from?.pathname || '/';
            navigate(from, { replace: true });
        }
    }, [currentUser, navigate, location]);

    // Cleanup auth status on unmount
    useEffect(() => {
        return () => {
            dispatch(resetAuthStatus());
        };
    }, [dispatch]);

    const onSubmit = (data) => {
        dispatch(loginUser(data));
    };

    const handleDemoLogin = () => {
        dispatch(setCurrentUser({
            _id: 'mock-user-1',
            username: 'DemoUser',
            email: 'demo@vybe.com',
            profileImage: null,
            createdAt: new Date().toISOString()
        }));
    };

    const togglePasswordVisible = () => {
        setPasswordVisible(!passwordVisible);
    };

    return (
        <>
            <div>
                <h2 className="mt-6 text-center text-3xl font-extrabold text-[var(--text-primary)]">
                    {t('auth.login')}
                </h2>
                <p className="mt-2 text-center text-sm text-[var(--text-secondary)]">
                    {t('auth.noAccount')}{' '}
                    <Link to="/signup" className="font-medium text-[var(--accent)] hover:text-[var(--accent-hover)]">
                        {t('auth.signup')}
                    </Link>
                </p>
            </div>
            
            {authStatus === 'failed' && (
                <div className="bg-[var(--error-soft)] border-l-4 border-[var(--error)] p-4 mb-4 mt-4 rounded-r-[var(--radius-md)]">
                    <div className="flex">
                        <div className="flex-shrink-0">
                            <svg className="h-5 w-5 text-[var(--error)]" viewBox="0 0 20 20" fill="currentColor">
                                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                            </svg>
                        </div>
                        <div className="ml-3">
                            <p className="text-sm text-[var(--error)]">
                                {authError?.message || t('common.error')}
                            </p>
                        </div>
                    </div>
                </div>
            )}

            <form className="mt-8 space-y-6" onSubmit={handleSubmit(onSubmit)} noValidate>
                <div className="space-y-4">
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
                                required: t('auth.emailRequired'),
                                pattern: {
                                    value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                                    message: t('auth.emailInvalid')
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
                                type={passwordVisible ? "text" : "password"}
                                autoComplete="current-password"
                                required
                                className={`appearance-none block w-full px-3 py-3 border ${errors.password ? 'border-[var(--error)]' : 'border-[var(--border-subtle)]'} bg-[var(--bg-elevated)] placeholder-[var(--text-secondary)] text-[var(--text-primary)] rounded-[var(--radius-md)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] sm:text-sm shadow-sm transition-colors duration-200 pr-10`}
                                placeholder="••••••••"
                                {...register("password", { required: t('auth.passwordRequired') })}
                            />
                            <button
                                type="button"
                                onClick={togglePasswordVisible}
                                className="absolute inset-y-0 right-0 px-3 flex items-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] focus:outline-none"
                            >
                                {passwordVisible ? (
                                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" />
                                    </svg>
                                ) : (
                                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                    </svg>
                                )
                            }
                            </button>
                        </div>
                        {errors.password && <p className="mt-1 text-sm text-[var(--error)]">{errors.password.message}</p>}
                    </div>
                </div>

                <div className="flex items-center justify-between">
                    <div className="flex items-center">
                        <input
                            id="remember-me"
                            type="checkbox"
                            className="h-4 w-4 text-[var(--accent)] focus:ring-[var(--accent-soft)] border-[var(--border-subtle)] rounded bg-[var(--bg-elevated)]"
                            {...register("rememberMe")}
                        />
                        <label htmlFor="remember-me" className="ml-2 block text-sm text-[var(--text-primary)]">
                            {t('auth.rememberMe')}
                        </label>
                    </div>

                    <div className="text-sm">
                        <button 
                            type="button"
                            onClick={() => setShowForgotModal(true)}
                            className="font-medium text-[var(--accent)] hover:text-[var(--accent-hover)] focus:outline-none"
                        >
                            {t('auth.forgotPassword')}
                        </button>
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
                        {authStatus === 'loading' ? t('auth.loggingIn') : t('auth.login')}
                    </button>

                    {isDev && (
                        <>
                            <div className="relative my-6">
                                <div className="absolute inset-0 flex items-center">
                                    <div className="w-full border-t border-[var(--border-subtle)]"></div>
                                </div>
                                <div className="relative flex justify-center text-sm">
                                    <span className="px-2 bg-[var(--bg-surface)] text-[var(--text-secondary)]">
                                        {t('auth.devMode')}
                                    </span>
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={handleDemoLogin}
                                className="w-full flex justify-center py-3 px-4 border border-[var(--border-subtle)] text-sm font-bold rounded-[var(--radius-md)] text-[var(--text-primary)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] shadow-[var(--shadow-sm)] transition-all duration-200"
                            >
                                {t('auth.demoLogin')}
                            </button>
                        </>
                    )}

                    <ForgotPasswordModal 
                        isOpen={showForgotModal} 
                        onClose={() => setShowForgotModal(false)} 
                    />
                </div>
            </form>
        </>
    );
};

export default Login;
