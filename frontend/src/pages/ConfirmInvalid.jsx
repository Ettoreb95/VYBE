import { Link } from 'react-router-dom';

export default function ConfirmInvalid() {
  return (
    <div className="min-h-screen flex flex-col justify-center items-center bg-[var(--bg-base)] px-4">
      <div className="w-full max-w-md">
        <div className="flex justify-center mb-8">
          <span className="text-4xl font-extrabold tracking-wider text-[var(--accent)]">VYBE</span>
        </div>

        <div className="bg-[var(--bg-surface)] rounded-[var(--radius-lg)] p-8 shadow-[var(--shadow-md)]">
          <div className="flex justify-center mb-4">
            <div className="w-16 h-16 rounded-full bg-[var(--error-soft)] flex items-center justify-center">
              <svg
                className="w-8 h-8 text-[var(--error)]"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M12 9v4" />
                <path d="M12 17h.01" />
                <path d="M10 2h4l8 8v4l-8 8h-4l-8-8v-4z" />
              </svg>
            </div>
          </div>

          <h2 className="text-2xl font-bold text-[var(--text-primary)] text-center mb-2">
            Link non valido
          </h2>
          <p className="text-sm text-[var(--text-secondary)] text-center mb-6">
            Il link di conferma non è valido o non esiste.
          </p>

          <Link
            to="/signup"
            className="w-full inline-flex justify-center py-3 px-4 border border-transparent text-sm font-bold rounded-[var(--radius-md)] text-white bg-[var(--accent)] hover:bg-[var(--accent-hover)] transition-all duration-200"
          >
            Torna alla registrazione
          </Link>

          <div className="mt-6 text-center">
            <Link
              to="/login"
              className="text-sm text-[var(--accent)] hover:text-[var(--accent-hover)]"
            >
              Vai al login
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
