/**
 * Validatore per i file di localizzazione.
 * Confronta un oggetto locale con lo schema di riferimento.
 *
 * @param {Object} locale - L'oggetto con le traduzioni da validare
 * @param {Object} schema - Lo schema di riferimento (localeSchema)
 * @param {string} [prefix=''] - Prefisso per la ricorsione (uso interno)
 * @returns {{ missing: string[], extra: string[], coverage: string }} Report di validazione
 */
export const validateLocale = (locale, schema, prefix = '') => {
  let missing = [];
  let extra = [];
  let totalKeys = 0;

  // Funzione helper per contare le chiavi foglia nello schema
  const countSchemaKeys = (obj) => {
    let count = 0;
    for (const key in obj) {
      if (typeof obj[key] === 'object' && obj[key] !== null && !Array.isArray(obj[key])) {
        count += countSchemaKeys(obj[key]);
      } else {
        count++;
      }
    }
    return count;
  };

  // Se è la chiamata radice, contiamo le chiavi totali
  if (prefix === '') {
    totalKeys = countSchemaKeys(schema);
  }

  // Verifica chiavi mancanti e ricorsione
  for (const key in schema) {
    const currentPath = prefix ? `${prefix}.${key}` : key;

    // Caso 1: La chiave manca nel locale
    if (locale[key] === undefined) {
      missing.push(currentPath);
    }
    // Caso 2: La chiave esiste ma è un oggetto nello schema e non nel locale (o viceversa)
    else if (
      typeof schema[key] === 'object' &&
      schema[key] !== null &&
      !Array.isArray(schema[key])
    ) {
      if (typeof locale[key] !== 'object' || locale[key] === null) {
        missing.push(`${currentPath} (type mismatch: expected object)`);
      } else {
        // Ricorsione
        const result = validateLocale(locale[key], schema[key], currentPath);
        missing = [...missing, ...result.missing];
        extra = [...extra, ...result.extra];
      }
    }
  }

  // Verifica chiavi extra (presenti in locale ma non in schema)
  for (const key in locale) {
    const currentPath = prefix ? `${prefix}.${key}` : key;
    if (schema[key] === undefined) {
      extra.push(currentPath);
    }
  }

  // Calcolo coverage solo alla fine della ricorsione principale
  let coverage = '100%';
  if (prefix === '') {
    const missingCount = missing.length;
    // Calcolo semplificato: percentuale basata sulle chiavi mancanti rispetto al totale
    // Nota: questo è approssimativo se mancano interi oggetti, ma sufficiente per un check rapido
    const percentage =
      totalKeys > 0 ? Math.max(0, Math.round(((totalKeys - missingCount) / totalKeys) * 100)) : 100;
    coverage = `${percentage}%`;
  }

  return {
    missing,
    extra,
    coverage,
  };
};
