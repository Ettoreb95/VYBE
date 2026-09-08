import { useLanguage } from '../contexts/LanguageContext';

const Terms = () => {
  const { t, getValue } = useLanguage();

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

  const pageTitle = t('terms.pageTitle');
  const pageMeta = t('terms.pageMeta');
  const documentLines = getValue('terms.documentLines');
  const documentText = t('terms.document');
  const lines =
    Array.isArray(documentLines) && documentLines.length > 0
      ? documentLines.filter(Boolean)
      : typeof documentText === 'string'
        ? documentText.split('\n').filter(Boolean)
        : [];
  const sections = [];
  let currentSection = { title: '', items: [] };

  lines.forEach((line) => {
    const sepIndex = line.indexOf('|');
    const type = sepIndex === -1 ? 'P' : line.slice(0, sepIndex);
    const value = sepIndex === -1 ? line : line.slice(sepIndex + 1);

    if (type === 'H2') {
      if (currentSection.title || currentSection.items.length > 0) {
        sections.push(currentSection);
      }
      currentSection = { title: value, items: [] };
      return;
    }

    currentSection.items.push({ type, value });
  });

  if (currentSection.title || currentSection.items.length > 0) {
    sections.push(currentSection);
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 lg:px-8">
      <div className="space-y-6">
        <section className="glass-shell px-6 py-8 text-center sm:px-8 sm:py-10">
          <div className="mx-auto max-w-3xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--text-muted)]">
              Termini di servizio
            </p>
            <h1 className="mt-3 text-3xl font-extrabold tracking-[-0.05em] text-[var(--text-primary)] sm:text-4xl">
              {renderInlineBold(pageTitle)}
            </h1>
            <p className="mx-auto mt-4 max-w-[62ch] text-sm leading-7 text-[var(--text-secondary)] sm:text-[15px]">
              {renderInlineBold(pageMeta)}
            </p>
          </div>
        </section>

        <section className="mx-auto w-full max-w-4xl space-y-4">
          {sections.map((section, idx) => (
            <article key={`section-${idx}`} className="glass-surface px-5 py-5 sm:px-6 sm:py-6">
              {section.title ? (
                <h2 className="mb-4 text-lg font-semibold text-[var(--text-primary)] sm:text-xl">
                  {renderInlineBold(section.title)}
                </h2>
              ) : null}

              <div className="space-y-3">
                {section.items.map((item, itemIdx) =>
                  item.type === 'SUB' ? (
                    <p
                      key={`item-${idx}-${itemIdx}`}
                      className="text-sm font-semibold leading-7 text-[var(--text-primary)] sm:text-[15px]"
                    >
                      {renderInlineBold(item.value)}
                    </p>
                  ) : (
                    <p
                      key={`item-${idx}-${itemIdx}`}
                      className="text-sm leading-7 text-[var(--text-secondary)] sm:text-[15px]"
                    >
                      {renderInlineBold(item.value)}
                    </p>
                  ),
                )}
              </div>
            </article>
          ))}
        </section>
      </div>
    </div>
  );
};

export default Terms;
