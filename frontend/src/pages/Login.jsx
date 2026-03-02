import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { loginUser, resetAuthStatus, setCurrentUser } from '../redux/userSlice';

const Login = () => {
    const { register, handleSubmit, formState: { errors } } = useForm();
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const location = useLocation();
    const { currentUser, authStatus, authError } = useSelector((state) => state.user);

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
            profileImage: 'https://api.dicebear.com/7.x/avataaars/svg?seed=DemoUser',
            createdAt: new Date().toISOString()
        }));
    };

    return (
        <>
            <div>
                <h2 className="mt-6 text-center text-3xl font-extrabold text-[var(--text-primary)]">
                    Accedi al tuo account
                </h2>
                <p className="mt-2 text-center text-sm text-[var(--text-secondary)]">
                    Oppure{' '}
                    <Link to="/signup" className="font-medium text-[var(--accent)] hover:text-[var(--accent-hover)]">
                        crea un nuovo account
                    </Link>
                </p>
            </div>
            
            {authStatus === 'failed' && (
                <div className="bg-[var(--error-soft)] border-l-4 border-[var(--error)] p-4 mb-4 mt-4">
                    <div className="flex">
                        <div className="flex-shrink-0">
                            <svg className="h-5 w-5 text-[var(--error)]" viewBox="0 0 20 20" fill="currentColor">
                                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                            </svg>
                        </div>
                        <div className="ml-3">
                            <p className="text-sm text-[var(--error)]">
                                {authError?.message || "Login failed. Please check your credentials."}
                            </p>
                        </div>
                    </div>
                </div>
            )}

            <form className="mt-8 space-y-6" onSubmit={handleSubmit(onSubmit)} noValidate>
                    <input type="hidden" name="remember" value="true" />
                    <div className="space-y-4">
                        <div>
                            <label htmlFor="email-address" className="sr-only">Email address</label>
                            <input
                                id="email-address"
                                name="email"
                                type="email"
                                autoComplete="email"
                                required
                                className={`appearance-none block w-full px-3 py-3 border ${errors.email ? 'border-[var(--error)]' : 'border-[var(--border-subtle)]'} bg-[var(--bg-elevated)] placeholder-[var(--text-secondary)] text-[var(--text-primary)] rounded-[var(--radius-md)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] sm:text-sm shadow-sm transition-colors duration-200`}
                                placeholder="Email address"
                                {...register("email", { 
                                    required: "Email is required",
                                    pattern: {
                                        value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                                        message: "Invalid email address"
                                    }
                                })}
                            />
                            {errors.email && <p className="mt-1 text-sm text-[var(--error)]">{errors.email.message}</p>}
                        </div>
                        <div>
                            <label htmlFor="password" className="sr-only">Password</label>
                            <input
                                id="password"
                                name="password"
                                type="password"
                                autoComplete="current-password"
                                required
                                className={`appearance-none block w-full px-3 py-3 border ${errors.password ? 'border-[var(--error)]' : 'border-[var(--border-subtle)]'} bg-[var(--bg-elevated)] placeholder-[var(--text-secondary)] text-[var(--text-primary)] rounded-[var(--radius-md)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] sm:text-sm shadow-sm transition-colors duration-200`}
                                placeholder="Password"
                                {...register("password", { required: "Password is required" })}
                            />
                            {errors.password && <p className="mt-1 text-sm text-[var(--error)]">{errors.password.message}</p>}
                        </div>
                    </div>

                    <div className="flex items-center justify-between">
                        <div className="flex items-center">
                            <input
                                id="remember-me"
                                name="remember-me"
                                type="checkbox"
                                className="h-4 w-4 text-[var(--accent)] focus:ring-[var(--accent-soft)] border-[var(--border-subtle)] rounded"
                            />
                            <label htmlFor="remember-me" className="ml-2 block text-sm text-[var(--text-primary)]">
                                Remember me
                            </label>
                        </div>

                        <div className="text-sm">
                            <a href="#" className="font-medium text-[var(--accent)] hover:text-[var(--accent-hover)]">
                                Forgot your password?
                            </a>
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
                            {authStatus === 'loading' ? 'Accesso in corso...' : 'Accedi'}
                        </button>

                        <div className="relative my-6">
                            <div className="absolute inset-0 flex items-center">
                                <div className="w-full border-t border-[var(--border-subtle)]"></div>
                            </div>
                            <div className="relative flex justify-center text-sm">
                                <span className="px-2 bg-[var(--bg-surface)] text-[var(--text-secondary)]">
                                    Sviluppo & Demo
                                </span>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={handleDemoLogin}
                            className="w-full flex justify-center py-3 px-4 border border-[var(--border-subtle)] text-sm font-bold rounded-[var(--radius-md)] text-[var(--text-primary)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] shadow-[var(--shadow-sm)] transition-all duration-200"
                        >
                            Accedi come Ospite (Demo)
                        </button>
                    </div>
                </form>
        </>
    );
};

export default Login;
