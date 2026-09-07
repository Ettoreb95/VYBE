import React, { Suspense, lazy } from 'react';
import BackToTop from './BackToTop';
import Footer from './Footer';
import { config } from '../../config';
import PropTypes from 'prop-types';

const PageAnalyzer = lazy(() => import('../Dev/PageAnalyzer'));

const PublicLayout = ({ children }) => {
  return (
    <div className="relative min-h-screen overflow-hidden bg-[var(--bg-base)] font-sans transition-colors duration-300 lg:flex lg:flex-row">
      <div
        className="pointer-events-none absolute inset-0"
        style={{ backgroundImage: 'var(--auth-ambient-overlay)' }}
      />

      {/* Left Column - Desktop Only */}
      <div className="relative hidden overflow-hidden lg:flex lg:w-[46%] lg:items-stretch lg:justify-center">
        <div
          className="absolute inset-0"
          style={{ backgroundImage: 'var(--auth-hero-gradient)' }}
        />
        <div
          className="absolute inset-0"
          style={{ backgroundImage: 'var(--auth-hero-atmosphere)' }}
        />
        <div
          className="absolute -left-16 top-16 h-56 w-56 rounded-full border blur-3xl"
          style={{
            borderColor: 'var(--auth-hero-border)',
            backgroundColor: 'var(--auth-hero-surface)',
          }}
        />
        <div
          className="absolute bottom-10 right-8 h-72 w-72 rounded-full border blur-3xl"
          style={{
            borderColor: 'var(--auth-hero-border-soft)',
            backgroundColor: 'var(--auth-hero-surface-contrast)',
          }}
        />

        <div className="relative z-10 flex w-full max-w-[680px] flex-col justify-between px-10 py-12 xl:px-14 xl:py-14">
          <div>
            <span
              className="inline-flex rounded-full border px-4 py-1 text-[11px] font-semibold uppercase tracking-[0.24em] backdrop-blur-xl"
              style={{
                borderColor: 'var(--auth-hero-chip-border)',
                backgroundColor: 'var(--auth-hero-surface)',
                color: 'var(--auth-hero-text-strong)',
              }}
            >
              Private Access Layer
            </span>
            <h1 className="mt-8 text-6xl font-extrabold tracking-[-0.08em] text-[var(--auth-hero-text)] xl:text-7xl">
              VYBE
            </h1>
            <p className="mt-6 max-w-[460px] text-[28px] font-medium leading-[1.2] tracking-[-0.03em] text-[var(--auth-hero-text-strong)] xl:text-[34px]">
              Uno spazio sociale progettato come un oggetto di design: preciso, calmo, intenzionale.
            </p>
            <p className="mt-5 max-w-[420px] text-sm leading-7 text-[var(--auth-hero-text-soft)] xl:text-[15px]">
              Accesso e registrazione devono sembrare parte di un sistema premium, con superfici
              leggere, profondita controllata e nessun rumore superfluo.
            </p>
          </div>

          <div className="grid gap-4 xl:grid-cols-[1.25fr_0.95fr]">
            <div
              className="rounded-[28px] border p-5 backdrop-blur-[24px] shadow-[var(--shadow-modal)]"
              style={{
                borderColor: 'var(--auth-hero-border)',
                backgroundColor: 'var(--auth-hero-surface)',
              }}
            >
              <div className="text-[10px] font-medium uppercase tracking-[0.24em] text-[var(--auth-hero-text-muted)]">
                Auth Experience
              </div>
              <div className="mt-3 text-xl font-semibold tracking-[-0.03em] text-[var(--auth-hero-text)]">
                Ingresso chiaro. Presenza memorabile.
              </div>
              <div className="mt-4 grid gap-3 text-sm text-[var(--auth-hero-text-soft)]">
                <div
                  className="rounded-2xl border px-3 py-3"
                  style={{
                    borderColor: 'var(--auth-hero-border-soft)',
                    backgroundColor: 'var(--auth-hero-surface)',
                  }}
                >
                  Interfaccia rigorosa con gerarchie nitide e materiali vetrosi.
                </div>
                <div
                  className="rounded-2xl border px-3 py-3"
                  style={{
                    borderColor: 'var(--auth-hero-border-soft)',
                    backgroundColor: 'var(--auth-hero-surface)',
                  }}
                >
                  Percorso rapido per entrare, registrarsi e iniziare senza attriti.
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div
                className="rounded-[26px] border p-4 backdrop-blur-[20px] shadow-[var(--shadow-card)]"
                style={{
                  borderColor: 'var(--auth-hero-border)',
                  backgroundColor: 'var(--auth-hero-surface-strong)',
                }}
              >
                <div className="text-[10px] font-medium uppercase tracking-[0.22em] text-[var(--auth-hero-text-faint)]">
                  Materials
                </div>
                <div className="mt-2 text-sm font-medium text-[var(--auth-hero-text)]">
                  Glass, blur, contrasto, respiro.
                </div>
              </div>
              <div
                className="rounded-[26px] border p-4 backdrop-blur-[20px] shadow-[var(--shadow-card)]"
                style={{
                  borderColor: 'var(--auth-hero-border)',
                  backgroundColor: 'var(--auth-hero-surface-contrast)',
                }}
              >
                <div className="text-[10px] font-medium uppercase tracking-[0.22em] text-[var(--auth-hero-text-faint)]">
                  Rhythm
                </div>
                <div className="mt-2 text-sm font-medium text-[var(--auth-hero-text)]">
                  Campi stabili, contenuto centrato, zero spazio morto.
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right Column - Content */}
      <div className="relative flex flex-1 flex-col">
        <div
          className="pointer-events-none absolute inset-0"
          style={{ backgroundImage: 'var(--auth-content-overlay)' }}
        />

        {/* Mobile Header (< lg) */}
        <div className="relative z-10 px-4 pt-4 lg:hidden sm:px-6">
          <div className="glass-shell flex items-center justify-between px-4 py-3">
            <div>
              <div className="text-[10px] font-medium uppercase tracking-[0.22em] text-[var(--text-muted)]">
                Auth Layer
              </div>
              <div className="text-xl font-extrabold tracking-[0.14em] text-[var(--accent)]">
                VYBE
              </div>
            </div>
            <div className="rounded-full border border-[var(--glass-border)] bg-[var(--bg-elevated)] px-3 py-1 text-[11px] font-medium text-[var(--text-secondary)]">
              Accesso sicuro
            </div>
          </div>
        </div>

        {/* Main Content Area */}
        <main className="relative z-10 flex flex-grow flex-col justify-center px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-12 xl:px-12">
          <div className="mx-auto w-full max-w-[560px]">
            <div className="mb-4 px-1 text-center lg:hidden">
              <div className="text-[10px] font-medium uppercase tracking-[0.24em] text-[var(--text-muted)]">
                Premium Access
              </div>
              <div className="mt-2 text-2xl font-semibold tracking-[-0.04em] text-[var(--text-primary)]">
                Entra in un ambiente calmo, nitido, memorabile.
              </div>
            </div>

            <div className="glass-elevated px-5 py-6 sm:px-8 sm:py-8">{children}</div>
          </div>
        </main>

        <div className="mt-auto">
          <Footer compact />
        </div>
      </div>

      <BackToTop />
      {config.enablePageAnalyzer && (
        <Suspense fallback={null}>
          <PageAnalyzer />
        </Suspense>
      )}
    </div>
  );
};

export default PublicLayout;

PublicLayout.propTypes = {
  children: PropTypes.node,
};
