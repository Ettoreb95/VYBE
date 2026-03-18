import React from 'react';

const DesignPreview = () => {
  return (
    <div className="max-w-3xl mx-auto">
      <div className="bg-[var(--bg-surface)] p-6 rounded-[var(--radius-lg)] shadow-[var(--shadow-card)] border border-[var(--border-subtle)]">
        <h1 className="text-3xl font-bold mb-4 text-[var(--text-primary)]">Design Preview</h1>
        <p className="text-[var(--text-secondary)] mb-6">
          Questa pagina mostra anteprime dell'interfaccia. Usa le rotte di preview già esistenti per
          testare layout e componenti.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <a
            href="/preview-home"
            className="block p-4 rounded-md border border-[var(--border)] hover:bg-[var(--bg-card)] transition"
          >
            <span className="text-[var(--text-primary)] font-semibold">Preview Home</span>
            <p className="text-[var(--text-secondary)]">Layout principale con feed.</p>
          </a>
          <a
            href="/preview-explore"
            className="block p-4 rounded-md border border-[var(--border)] hover:bg-[var(--bg-card)] transition"
          >
            <span className="text-[var(--text-primary)] font-semibold">Preview Explore</span>
            <p className="text-[var(--text-secondary)]">Pagina esplora utenti e contenuti.</p>
          </a>
          <a
            href="/preview-thread"
            className="block p-4 rounded-md border border-[var(--border)] hover:bg-[var(--bg-card)] transition"
          >
            <span className="text-[var(--text-primary)] font-semibold">Preview Thread</span>
            <p className="text-[var(--text-secondary)]">Dettaglio discussione/post.</p>
          </a>
        </div>
      </div>
    </div>
  );
};

export default DesignPreview;
