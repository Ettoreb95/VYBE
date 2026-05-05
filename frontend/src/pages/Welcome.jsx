import { useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';

export default function Welcome() {
  const location = useLocation();
  const name = useMemo(() => {
    const params = new URLSearchParams(location.search);
    return (params.get('name') || '').trim();
  }, [location.search]);

  return (
    <div className="min-h-screen flex flex-col justify-center items-center bg-[var(--bg-base)] px-4">
      <div className="w-full max-w-md">
        <div className="flex justify-center mb-8">
          <span className="text-4xl font-extrabold tracking-wider text-[var(--accent)]">VYBE</span>
        </div>

        <div className="bg-[var(--bg-surface)] rounded-[var(--radius-lg)] p-8 shadow-[var(--shadow-md)]">
          <div className="flex justify-center mb-4">
            <div className="w-16 h-16 rounded-full bg-[var(--success-soft)] flex items-center justify-center">
              <svg
                className="w-9 h-9 text-[var(--success)] animate-[pop_500ms_ease-out]"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M20 6L9 17l-5-5" />
              </svg>
            </div>
          </div>

          <style>{`@keyframes pop{0%{transform:scale(.6);opacity:0}100%{transform:scale(1);opacity:1}}`}</style>

          <h2 className="text-2xl font-bold text-[var(--text-primary)] text-center mb-2">
            Benvenuto in VYBE{name ? `, ${name}!` : '!'}
          </h2>
          <p className="text-sm text-[var(--text-secondary)] text-center mb-6">
            Il tuo account è stato confermato con successo.
          </p>

          <Link
            to="/login"
            className="w-full inline-flex justify-center py-3 px-4 border border-transparent text-sm font-bold rounded-[var(--radius-md)] text-white bg-[var(--accent)] hover:bg-[var(--accent-hover)] transition-all duration-200"
          >
            Vai al profilo
          </Link>
        </div>
      </div>
    </div>
  );
}
