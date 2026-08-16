import React from 'react';
import { useLanguage } from '../contexts/LanguageContext';

const Privacy = () => {
  const { t } = useLanguage();

  const renderInlineBold = (text) => {
    if (typeof text !== 'string' || !text) return text;
    const parts = text.split('**');
    if (parts.length < 3) return text;

    return parts.map((part, idx) => {
      const isBold = idx % 2 === 1;
      if (!isBold) return part;
      return <strong key={`b-${idx}`}>{part}</strong>;
    });
  };

  const pageTitle = t('privacyPolicy.pageTitle');
  const pageMeta = t('privacyPolicy.pageMeta');
  const documentText = t('privacyPolicy.document');
  const lines = typeof documentText === 'string' ? documentText.split('\n').filter(Boolean) : [];

  return (
    <div className="prose prose-invert max-w-none">
      <h1 className="text-3xl font-bold mb-6 text-[var(--text-primary)]">
        {renderInlineBold(pageTitle)}
      </h1>
      <p className="text-[var(--text-secondary)] mb-4">{renderInlineBold(pageMeta)}</p>
      <div className="bg-[var(--bg-surface)] p-6 rounded-[var(--radius-lg)] shadow-[var(--shadow-card)] border border-[var(--border-subtle)]">
        {lines.map((line, idx) => {
          const sepIndex = line.indexOf('|');
          const type = sepIndex === -1 ? 'P' : line.slice(0, sepIndex);
          const value = sepIndex === -1 ? line : line.slice(sepIndex + 1);

          if (type === 'H2') {
            return (
              <h2
                key={`l-${idx}`}
                className="text-xl font-semibold mt-6 mb-3 text-[var(--text-primary)]"
              >
                {renderInlineBold(value)}
              </h2>
            );
          }

          if (type === 'SUB') {
            return (
              <p key={`l-${idx}`} className="text-[var(--text-secondary)] mb-4">
                <span className="font-bold">{renderInlineBold(value)}</span>
              </p>
            );
          }

          return (
            <p key={`l-${idx}`} className="text-[var(--text-secondary)] mb-4">
              {renderInlineBold(value)}
            </p>
          );
        })}
      </div>
    </div>
  );
};

export default Privacy;
