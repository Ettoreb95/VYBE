import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import * as authApi from '../api/authApi';
import { loginUser, resetAuthStatus } from '../redux/userSlice';

const Signup = () => {
    const { register, handleSubmit, formState: { errors }, watch } = useForm();
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const { currentUser, authStatus, authError } = useSelector((state) => state.user);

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
        };
    }, [dispatch]);

    const onSubmit = async (data) => {
        try {
            // First signup
            await authApi.signup({
                username: data.username,
                email: data.email,
                password: data.password
            });
            
            // Then login automatically
            dispatch(loginUser({
                email: data.email,
                password: data.password
            }));
        } catch (error) {
            console.error("Signup failed", error);
            // Handle signup error (could be nice to put it in Redux too, but local state is fine for now or reuse authError)
            alert(error.response?.data?.message || "Signup failed");
        }
    };

    const password = watch("password");

    return (
        <>
            <div>
                <h2 className="mt-6 text-center text-3xl font-extrabold text-[var(--text-primary)]">
                    Create your account
                </h2>
                <p className="mt-2 text-center text-sm text-[var(--text-secondary)]">
                    Or{' '}
                    <Link to="/login" className="font-medium text-[var(--accent)] hover:text-[var(--accent-hover)]">
                        sign in to existing account
                    </Link>
                </p>
            </div>
            
            {authStatus === 'failed' && (
                <div className="bg-[var(--error-soft)] border-l-4 border-[var(--error)] p-4 mb-4 mt-4">
                    <div className="flex">
                        <div className="ml-3">
                            <p className="text-sm text-[var(--error)]">
                                {authError?.message || "Registration failed."}
                            </p>
                        </div>
                    </div>
                </div>
            )}

            <form className="mt-8 space-y-6" onSubmit={handleSubmit(onSubmit)}>
                    <div className="space-y-4">
                        <div>
                            <label htmlFor="username" className="sr-only">Username</label>
                            <input
                                id="username"
                                name="username"
                                type="text"
                                required
                                className={`appearance-none block w-full px-3 py-3 border ${errors.username ? 'border-[var(--error)]' : 'border-[var(--border-subtle)]'} bg-[var(--bg-elevated)] placeholder-[var(--text-secondary)] text-[var(--text-primary)] rounded-[var(--radius-md)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] sm:text-sm shadow-sm transition-colors duration-200`}
                                placeholder="Username"
                                {...register("username", { 
                                    required: "Username is required",
                                    minLength: { value: 3, message: "Username must be at least 3 characters" }
                                })}
                            />
                            {errors.username && <p className="mt-1 text-sm text-[var(--error)]">{errors.username.message}</p>}
                        </div>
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
                                autoComplete="new-password"
                                required
                                className={`appearance-none block w-full px-3 py-3 border ${errors.password ? 'border-[var(--error)]' : 'border-[var(--border-subtle)]'} bg-[var(--bg-elevated)] placeholder-[var(--text-secondary)] text-[var(--text-primary)] rounded-[var(--radius-md)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] sm:text-sm shadow-sm transition-colors duration-200`}
                                placeholder="Password"
                                {...register("password", { 
                                    required: "Password is required",
                                    minLength: { value: 6, message: "Password must be at least 6 characters" }
                                })}
                            />
                            {errors.password && <p className="mt-1 text-sm text-[var(--error)]">{errors.password.message}</p>}
                        </div>
                        <div>
                            <label htmlFor="confirmPassword" className="sr-only">Confirm Password</label>
                            <input
                                id="confirmPassword"
                                name="confirmPassword"
                                type="password"
                                autoComplete="new-password"
                                required
                                className={`appearance-none block w-full px-3 py-3 border ${errors.confirmPassword ? 'border-[var(--error)]' : 'border-[var(--border-subtle)]'} bg-[var(--bg-elevated)] placeholder-[var(--text-secondary)] text-[var(--text-primary)] rounded-[var(--radius-md)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent)] sm:text-sm shadow-sm transition-colors duration-200`}
                                placeholder="Confirm Password"
                                {...register("confirmPassword", { 
                                    required: "Please confirm your password",
                                    validate: value => value === password || "The passwords do not match"
                                })}
                            />
                            {errors.confirmPassword && <p className="mt-1 text-sm text-[var(--error)]">{errors.confirmPassword.message}</p>}
                        </div>
                    </div>

                    <div>
                        <button
                            type="submit"
                            disabled={authStatus === 'loading'}
                            className={`group relative w-full flex justify-center py-3 px-4 border border-transparent text-sm font-bold rounded-[var(--radius-md)] text-white shadow-[var(--shadow-sm)] transition-all duration-200 ${authStatus === 'loading' ? 'bg-[var(--accent-soft)]' : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)]'} focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[var(--accent-soft)]`}
                        >
                            {authStatus === 'loading' ? 'Creating account...' : 'Sign up'}
                        </button>
                    </div>
                </form>
        </>
    );
};

export default Signup;
