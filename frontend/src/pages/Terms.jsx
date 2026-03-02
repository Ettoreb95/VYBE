import React from 'react';
import SimpleLayout from '../components/Layout/SimpleLayout';

const Terms = () => {
    return (
        <SimpleLayout>
            <div className="prose prose-invert max-w-none">
                <h1 className="text-3xl font-bold mb-6 text-[var(--text-primary)]">Termini di Servizio</h1>
                <p className="text-[var(--text-secondary)] mb-4">
                    Ultimo aggiornamento: Marzo 2026
                </p>
                <div className="bg-[var(--bg-surface)] p-6 rounded-[var(--radius-lg)] shadow-[var(--shadow-card)] border border-[var(--border-subtle)]">
                    <p className="text-[var(--text-primary)] mb-4">
                        Benvenuto su VYBE. Utilizzando il nostro sito, accetti i presenti termini e condizioni.
                    </p>
                    <h2 className="text-xl font-semibold mt-6 mb-3 text-[var(--text-primary)]">1. Accettazione dei Termini</h2>
                    <p className="text-[var(--text-secondary)] mb-4">
                        Accedendo o utilizzando il nostro servizio, accetti di essere vincolato da questi Termini. Se non sei d'accordo con una qualsiasi parte dei termini, non puoi accedere al servizio.
                    </p>
                    <h2 className="text-xl font-semibold mt-6 mb-3 text-[var(--text-primary)]">2. Contenuti dell'Utente</h2>
                    <p className="text-[var(--text-secondary)] mb-4">
                        Sei responsabile per i contenuti che pubblichi su VYBE. Ci riserviamo il diritto di rimuovere qualsiasi contenuto che violi le nostre politiche.
                    </p>
                    <h2 className="text-xl font-semibold mt-6 mb-3 text-[var(--text-primary)]">3. Modifiche ai Termini</h2>
                    <p className="text-[var(--text-secondary)]">
                        Ci riserviamo il diritto di modificare o sostituire questi Termini in qualsiasi momento. Ti informeremo di eventuali modifiche sostanziali.
                    </p>
                </div>
            </div>
        </SimpleLayout>
    );
};

export default Terms;
