import React from 'react';
import SimpleLayout from '../components/Layout/SimpleLayout';

const Privacy = () => {
    return (
        <SimpleLayout>
            <div className="prose prose-invert max-w-none">
                <h1 className="text-3xl font-bold mb-6 text-[var(--text-primary)]">Informativa sulla Privacy</h1>
                <p className="text-[var(--text-secondary)] mb-4">
                    Ultimo aggiornamento: Marzo 2026
                </p>
                <div className="bg-[var(--bg-surface)] p-6 rounded-[var(--radius-lg)] shadow-[var(--shadow-card)] border border-[var(--border-subtle)]">
                    <p className="text-[var(--text-primary)] mb-4">
                        La tua privacy è importante per noi. Questa informativa descrive come raccogliamo, utilizziamo e proteggiamo i tuoi dati personali quando utilizzi VYBE.
                    </p>
                    <h2 className="text-xl font-semibold mt-6 mb-3 text-[var(--text-primary)]">1. Raccolta dei Dati</h2>
                    <p className="text-[var(--text-secondary)] mb-4">
                        Raccogliamo informazioni che ci fornisci direttamente, come quando crei un account, pubblichi contenuti o ci contatti.
                    </p>
                    <h2 className="text-xl font-semibold mt-6 mb-3 text-[var(--text-primary)]">2. Utilizzo dei Dati</h2>
                    <p className="text-[var(--text-secondary)] mb-4">
                        Utilizziamo i tuoi dati per fornire, mantenere e migliorare i nostri servizi, nonché per comunicare con te.
                    </p>
                    <h2 className="text-xl font-semibold mt-6 mb-3 text-[var(--text-primary)]">3. Protezione dei Dati</h2>
                    <p className="text-[var(--text-secondary)]">
                        Adottiamo misure di sicurezza adeguate per proteggere i tuoi dati da accessi non autorizzati o alterazioni.
                    </p>
                </div>
            </div>
        </SimpleLayout>
    );
};

export default Privacy;
