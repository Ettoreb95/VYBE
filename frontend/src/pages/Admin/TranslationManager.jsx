import { useState, useMemo } from 'react';
import it from '../../locales/it.json';
import { Save, Download, Upload, Search, Check, AlertCircle } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';

const TranslationManager = () => {
  const [filter, setFilter] = useState('');
  const [modifiedKeys, setModifiedKeys] = useState(new Set());
  const [showSaveSuccess, setShowSaveSuccess] = useState(false);
  const { t } = useLanguage();

  // Flatten object to key-value pairs for easy editing
  const flattenObject = (obj, prefix = '') => {
    return Object.keys(obj).reduce((acc, k) => {
      const pre = prefix.length ? prefix + '.' : '';
      if (typeof obj[k] === 'object' && obj[k] !== null && !Array.isArray(obj[k])) {
        Object.assign(acc, flattenObject(obj[k], pre + k));
      } else {
        acc[pre + k] = obj[k];
      }
      return acc;
    }, {});
  };

  const [flatTranslations, setFlatTranslations] = useState(flattenObject(it));

  // Handle value change
  const handleChange = (key, value) => {
    setFlatTranslations((prev) => ({ ...prev, [key]: value }));
    setModifiedKeys((prev) => new Set(prev).add(key));
  };

  // Filter keys
  const filteredKeys = useMemo(() => {
    return Object.keys(flatTranslations)
      .filter(
        (key) =>
          key.toLowerCase().includes(filter.toLowerCase()) ||
          String(flatTranslations[key]).toLowerCase().includes(filter.toLowerCase()),
      )
      .sort();
  }, [flatTranslations, filter]);

  // Export to JSON
  const handleExport = () => {
    // Unflatten object
    const unflatten = (data) => {
      const result = {};
      for (const i in data) {
        const keys = i.split('.');
        keys.reduce((r, e, j) => {
          return r[e] || (r[e] = keys.length - 1 === j ? data[i] : {});
        }, result);
      }
      return result;
    };

    const data = JSON.stringify(unflatten(flatTranslations), null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'it.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  // Import from JSON
  const handleImport = (event) => {
    const file = event.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const json = JSON.parse(e.target.result);
          const flat = flattenObject(json);
          setFlatTranslations(flat);
          setModifiedKeys(new Set(Object.keys(flat))); // Mark all as modified/loaded
          alert('Traduzioni importate con successo!');
        } catch (_error) {
          void _error;
          alert('Errore nel parsing del file JSON');
        }
      };
      reader.readAsText(file);
    }
  };

  const handleSave = () => {
    // In a real app, this would send data to backend
    console.log('Saving translations:', flatTranslations);
    setShowSaveSuccess(true);
    setTimeout(() => setShowSaveSuccess(false), 3000);
    setModifiedKeys(new Set());
  };

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">
            Gestione Traduzioni (Admin)
          </h1>
          <p className="text-[var(--text-secondary)]">
            Gestisci e localizza i testi dell'interfaccia utente
          </p>
        </div>

        <div className="flex gap-3">
          <label className="flex items-center gap-2 px-4 py-2 bg-[var(--bg-elevated)] border border-[var(--border-medium)] rounded-[var(--radius-md)] cursor-pointer hover:bg-[var(--bg-hover)] transition-colors text-[var(--text-primary)]">
            <Upload size={18} />
            <span>Importa</span>
            <input type="file" accept=".json" onChange={handleImport} className="hidden" />
          </label>

          <button
            onClick={handleExport}
            className="flex items-center gap-2 px-4 py-2 bg-[var(--bg-elevated)] border border-[var(--border-medium)] rounded-[var(--radius-md)] hover:bg-[var(--bg-hover)] transition-colors text-[var(--text-primary)]"
          >
            <Download size={18} />
            <span>Esporta</span>
          </button>

          <button
            onClick={handleSave}
            disabled={modifiedKeys.size === 0}
            className={`flex items-center gap-2 px-4 py-2 rounded-[var(--radius-md)] transition-colors text-white font-medium ${
              modifiedKeys.size > 0
                ? 'bg-[var(--accent)] hover:bg-[var(--accent-hover)]'
                : 'bg-[var(--text-muted)] cursor-not-allowed'
            }`}
          >
            <Save size={18} />
            <span>Salva Modifiche</span>
          </button>
        </div>
      </div>

      {showSaveSuccess && (
        <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-[var(--radius-md)] flex items-center gap-3 text-green-800">
          <Check size={20} />
          <span>Traduzioni salvate con successo! (Simulazione)</span>
        </div>
      )}

      <div className="bg-[var(--bg-surface)] rounded-[var(--radius-lg)] shadow-[var(--shadow-card)] border border-[var(--border-subtle)] overflow-hidden">
        {/* Toolbar */}
        <div className="p-4 border-b border-[var(--border-subtle)] bg-[var(--bg-base)]">
          <div className="relative max-w-md">
            <Search
              className="absolute left-3 top-1/2 transform -translate-y-1/2 text-[var(--text-muted)]"
              size={18}
            />
            <input
              type="text"
              placeholder={t('admin.translations.searchPlaceholder')}
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-[var(--radius-md)] border border-[var(--border-medium)] bg-[var(--bg-input)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />
          </div>
        </div>

        {/* Table Header */}
        <div className="hidden grid-cols-12 gap-4 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 text-sm font-semibold text-[var(--text-secondary)] md:grid">
          <div className="col-span-5">Chiave</div>
          <div className="col-span-7">Traduzione (Italiano)</div>
        </div>

        {/* List */}
        <div className="max-h-[600px] overflow-y-auto">
          {filteredKeys.length > 0 ? (
            filteredKeys.map((key) => (
              <div
                key={key}
                className="grid grid-cols-1 items-center gap-3 border-b border-[var(--border-subtle)] p-4 transition-colors hover:bg-[var(--bg-hover)] md:grid-cols-12 md:gap-4"
              >
                <div className="font-mono text-xs text-[var(--text-secondary)] break-all md:col-span-5">
                  <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)] md:hidden">
                    Chiave
                  </span>
                  {key}
                  {modifiedKeys.has(key) && (
                    <span
                      className="ml-2 inline-block w-2 h-2 rounded-full bg-[var(--accent)]"
                      title="Modificato"
                    ></span>
                  )}
                </div>
                <div className="md:col-span-7">
                  <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)] md:hidden">
                    Traduzione
                  </span>
                  <input
                    type="text"
                    value={flatTranslations[key]}
                    onChange={(e) => handleChange(key, e.target.value)}
                    className="w-full px-3 py-1.5 rounded-[var(--radius-sm)] border border-transparent bg-transparent hover:bg-[var(--bg-input)] focus:bg-[var(--bg-input)] focus:border-[var(--border-medium)] focus:ring-1 focus:ring-[var(--accent)] transition-all text-sm text-[var(--text-primary)]"
                  />
                </div>
              </div>
            ))
          ) : (
            <div className="p-8 text-center text-[var(--text-muted)] flex flex-col items-center">
              <AlertCircle size={48} className="mb-4 opacity-50" />
              <p>Nessuna traduzione trovata per "{filter}"</p>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-1 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs text-[var(--text-muted)] sm:flex-row sm:justify-between">
          <span>Totale chiavi: {Object.keys(flatTranslations).length}</span>
          <span>Chiavi filtrate: {filteredKeys.length}</span>
        </div>
      </div>
    </div>
  );
};

export default TranslationManager;
