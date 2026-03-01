import React from 'react';
import { Link } from 'react-router-dom';

const NotFound = () => {
    return (
        <div className="min-h-[80vh] flex flex-col items-center justify-center px-4 sm:px-6 lg:px-8">
            <div className="text-center">
                <p className="text-base font-semibold text-[var(--accent)] tracking-wide uppercase">404</p>
                <h1 className="mt-2 text-4xl font-extrabold text-[var(--text-primary)] tracking-tight sm:text-5xl">
                    Pagina non trovata
                </h1>
                <p className="mt-4 text-lg text-[var(--text-secondary)]">
                    Siamo spiacenti, non riusciamo a trovare la pagina che stai cercando.
                </p>
                <div className="mt-6">
                    <Link
                        to="/"
                        className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-[var(--radius-md)] shadow-[var(--shadow-sm)] text-white bg-[var(--accent)] hover:bg-[var(--accent)]/90 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[var(--accent-soft)] transition-all"
                    >
                        Torna alla Home
                    </Link>
                </div>
            </div>
        </div>
    );
};

export default NotFound;
