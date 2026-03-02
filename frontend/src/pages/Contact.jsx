import React from 'react';
import SimpleLayout from '../components/Layout/SimpleLayout';

const Contact = () => {
    return (
        <SimpleLayout>
            <div className="prose prose-invert max-w-none">
                <h1 className="text-3xl font-bold mb-6 text-[var(--text-primary)]">Contattaci</h1>
                <p className="text-[var(--text-secondary)] mb-4">
                    Hai domande o suggerimenti? Siamo qui per aiutarti.
                </p>
                <div className="bg-[var(--bg-surface)] p-6 rounded-[var(--radius-lg)] shadow-[var(--shadow-card)] border border-[var(--border-subtle)]">
                    <p className="text-[var(--text-primary)] mb-4">
                        Puoi contattarci tramite i seguenti canali:
                    </p>
                    <ul className="list-disc list-inside text-[var(--text-secondary)] space-y-2 mb-6">
                        <li>
                            <span className="font-semibold text-[var(--text-primary)]">Email:</span> <a href="mailto:support@vybe.com" className="text-[var(--accent)] hover:underline">support@vybe.com</a>
                        </li>
                        <li>
                            <span className="font-semibold text-[var(--text-primary)]">Twitter/X:</span> <a href="https://twitter.com/vybe" className="text-[var(--accent)] hover:underline">@vybe</a>
                        </li>
                        <li>
                            <span className="font-semibold text-[var(--text-primary)]">Indirizzo:</span> Via dell'Innovazione 42, 20100 Milano, Italia
                        </li>
                    </ul>
                    <h2 className="text-xl font-semibold mt-6 mb-3 text-[var(--text-primary)]">Orari di Supporto</h2>
                    <p className="text-[var(--text-secondary)]">
                        Il nostro team di supporto è disponibile dal Lunedì al Venerdì, dalle 9:00 alle 18:00 CET.
                    </p>
                </div>
            </div>
        </SimpleLayout>
    );
};

export default Contact;
