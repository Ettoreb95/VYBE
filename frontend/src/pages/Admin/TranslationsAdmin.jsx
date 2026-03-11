import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { localeSchema } from '../../locales/schema';

// Import base locales
import it from '../../locales/it';
import en from '../../locales/en';
import es from '../../locales/es';
import fr from '../../locales/fr';

// Configuration
const STORAGE_KEY_OVERRIDES = 'vybe_i18n_overrides';
const STORAGE_KEY_HISTORY = 'vybe_i18n_history';
const LANGUAGES = ['it', 'en', 'es', 'fr'];

const TranslationsAdmin = () => {
  const { t: _t } = useLanguage();
  
  // State
  const [baseLocales, _setBaseLocales] = useState({ it, en, es, fr });
  const [overrides, setOverrides] = useState({});
  const [history, setHistory] = useState({});
  const [filters, setFilters] = useState({
    namespace: 'all',
    status: 'all',
    search: ''
  });
  const [editingCell, setEditingCell] = useState(null); // { key, lang }
  const [editValue, setEditValue] = useState('');
  const [showHistoryModal, setShowHistoryModal] = useState(null); // key
  const [showMissingModal, setShowMissingModal] = useState(null); // lang

  // Load from localStorage on mount
  useEffect(() => {
    const loadedOverrides = JSON.parse(localStorage.getItem(STORAGE_KEY_OVERRIDES) || '{}');
    const loadedHistory = JSON.parse(localStorage.getItem(STORAGE_KEY_HISTORY) || '{}');
    setOverrides(loadedOverrides);
    setHistory(loadedHistory);
  }, []);

  // Helper: Flatten keys from schema
  const getAllKeys = useCallback((obj, prefix = '') => {
    return Object.keys(obj).reduce((acc, k) => {
      const pre = prefix.length ? prefix + '.' : '';
      if (typeof obj[k] === 'object' && obj[k] !== null && !Array.isArray(obj[k])) {
        return [...acc, ...getAllKeys(obj[k], pre + k)];
      }
      return [...acc, pre + k];
    }, []);
  }, []);

  const allKeys = useMemo(() => getAllKeys(localeSchema), [getAllKeys]);

  // Helper: Get value with override
  const getValue = useCallback((lang, key) => {
    // Check override first
    if (overrides[lang] && overrides[lang][key] !== undefined) {
      return overrides[lang][key];
    }
    // Then check base locale
    const keys = key.split('.');
    let value = baseLocales[lang];
    for (const k of keys) {
      value = value ? value[k] : undefined;
    }
    return value;
  }, [baseLocales, overrides]);

  // Helper: Get status
  const getStatus = useCallback((key) => {
    const statuses = LANGUAGES.map(lang => {
      const val = getValue(lang, key);
      return val && val !== '' ? 1 : 0;
    });
    const total = statuses.reduce((a, b) => a + b, 0);
    if (total === LANGUAGES.length) return 'complete';
    if (total === 0) return 'missing';
    return 'partial';
  }, [getValue]);

  // Filtered Keys
  const filteredKeys = useMemo(() => {
    return allKeys.filter(key => {
      // Filter by Namespace
      if (filters.namespace !== 'all' && !key.startsWith(filters.namespace + '.')) return false;
      
      // Filter by Search
      if (filters.search) {
        const searchLower = filters.search.toLowerCase();
        if (key.toLowerCase().includes(searchLower)) return true;
        // Search in values
        const inValues = LANGUAGES.some(lang => {
          const val = getValue(lang, key);
          return val && String(val).toLowerCase().includes(searchLower);
        });
        if (!inValues) return false;
      }

      // Filter by Status
      if (filters.status !== 'all') {
        const status = getStatus(key);
        if (filters.status === 'complete' && status !== 'complete') return false;
        if (filters.status === 'partial' && status !== 'partial') return false;
        if (filters.status === 'missing' && status !== 'missing') return false;
      }

      return true;
    });
  }, [allKeys, filters, getValue, getStatus]);

  // Stats
  const stats = useMemo(() => {
    const result = {};
    LANGUAGES.forEach(lang => {
      let filled = 0;
      allKeys.forEach(key => {
        const val = getValue(lang, key);
        if (val && val !== '') filled++;
      });
      result[lang] = Math.round((filled / allKeys.length) * 100);
    });
    return result;
  }, [allKeys, getValue]);

  // Handlers
  const handleEditStart = (key, lang, currentValue) => {
    setEditingCell({ key, lang });
    setEditValue(currentValue || '');
  };

  const handleEditCancel = () => {
    setEditingCell(null);
    setEditValue('');
  };

  const handleEditSave = () => {
    if (!editingCell) return;
    const { key, lang } = editingCell;
    
    // Update Overrides
    const newOverrides = { ...overrides };
    if (!newOverrides[lang]) newOverrides[lang] = {};
    newOverrides[lang][key] = editValue;
    setOverrides(newOverrides);
    localStorage.setItem(STORAGE_KEY_OVERRIDES, JSON.stringify(newOverrides));

    // Update History
    const newHistory = { ...history };
    if (!newHistory[key]) newHistory[key] = [];
    newHistory[key].unshift({
      timestamp: new Date().toISOString(),
      lang,
      value: editValue,
      prevValue: getValue(lang, key)
    });
    // Keep last 5
    if (newHistory[key].length > 5) newHistory[key].pop();
    setHistory(newHistory);
    localStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(newHistory));

    setEditingCell(null);
  };

  const handleRestore = (key, lang) => {
    const newOverrides = { ...overrides };
    if (newOverrides[lang]) {
      delete newOverrides[lang][key];
      if (Object.keys(newOverrides[lang]).length === 0) delete newOverrides[lang];
      setOverrides(newOverrides);
      localStorage.setItem(STORAGE_KEY_OVERRIDES, JSON.stringify(newOverrides));
    }
  };

  // Export / Import
  const handleExportJSON = (lang) => {
    // Merge base + overrides
    // Needs deep merge helper or reconstruction
    const merged = JSON.parse(JSON.stringify(baseLocales[lang]));
    
    // Apply overrides
    if (overrides[lang]) {
      Object.keys(overrides[lang]).forEach(key => {
        const parts = key.split('.');
        let current = merged;
        for (let i = 0; i < parts.length - 1; i++) {
          if (!current[parts[i]]) current[parts[i]] = {};
          current = current[parts[i]];
        }
        current[parts[parts.length - 1]] = overrides[lang][key];
      });
    }

    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(merged, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", `${lang}.json`);
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  const handleImportJSON = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Try to guess lang from filename
    let lang = file.name.split('.')[0];
    if (!LANGUAGES.includes(lang)) {
        lang = window.prompt(`Enter language code for import (${LANGUAGES.join(', ')}):`);
    }

    if (!LANGUAGES.includes(lang)) {
        alert('Invalid language code.');
        return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const json = JSON.parse(event.target.result);
        if (window.confirm(`Importing ${file.name} to ${lang.toUpperCase()}. This will override existing values. Continue?`)) {
            // Flatten imported JSON to update overrides
            const flatImport = getAllKeys(json).reduce((acc, key) => {
                const parts = key.split('.');
                let val = json;
                for(let p of parts) val = val ? val[p] : undefined;
                if(val) acc[key] = val;
                return acc;
            }, {});

            const newOverrides = { ...overrides };
            newOverrides[lang] = { ...(newOverrides[lang] || {}), ...flatImport };
            setOverrides(newOverrides);
            localStorage.setItem(STORAGE_KEY_OVERRIDES, JSON.stringify(newOverrides));
            alert('Import successful!');
        }
      } catch (err) {
        console.error(err);
        alert('Invalid JSON file');
      }
    };
    reader.readAsText(file);
    // Reset input
    e.target.value = '';
  };

  // XLIFF Export
  const handleExportXLIFF = (lang) => {
    let xliff = `<?xml version="1.0" encoding="UTF-8"?>
<xliff version="1.2" xmlns="urn:oasis:names:tc:xliff:document:1.2">
  <file source-language="en" target-language="${lang}" datatype="plaintext" original="ng2.template">
    <body>`;

    allKeys.forEach(key => {
        const sourceVal = getValue('en', key) || '';
        const targetVal = getValue(lang, key) || '';
        xliff += `
      <trans-unit id="${key}">
        <source>${sourceVal.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</source>
        <target>${targetVal.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</target>
      </trans-unit>`;
    });

    xliff += `
    </body>
  </file>
</xliff>`;

    const blob = new Blob([xliff], { type: 'application/x-xliff+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${lang}.xlf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="p-6 bg-[var(--bg-base)] min-h-screen text-[var(--text-primary)]">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Translation Manager</h1>
        <div className="flex gap-4">
          {LANGUAGES.map(lang => (
            <div 
                key={lang} 
                className="flex flex-col items-center bg-[var(--bg-card)] p-2 rounded shadow text-sm cursor-pointer hover:bg-[var(--bg-hover)] transition-colors"
                onClick={() => setShowMissingModal(lang)}
                title="Click to view missing keys"
            >
              <span className="font-bold uppercase">{lang}</span>
              <span className={`text-xs ${stats[lang] === 100 ? 'text-green-500' : 'text-yellow-500'}`}>
                {stats[lang]}%
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Toolbar */}
      <div className="bg-[var(--bg-surface)] p-4 rounded-lg shadow mb-6 flex flex-wrap gap-4 items-center">
        <input
          type="text"
          placeholder="Search keys or text..."
          className="bg-[var(--bg-input)] border border-[var(--border)] rounded px-3 py-2 text-sm w-64 focus:outline-none focus:border-[var(--accent)]"
          value={filters.search}
          onChange={e => setFilters({ ...filters, search: e.target.value })}
        />

        <select
          className="bg-[var(--bg-input)] border border-[var(--border)] rounded px-3 py-2 text-sm focus:outline-none focus:border-[var(--accent)]"
          value={filters.namespace}
          onChange={e => setFilters({ ...filters, namespace: e.target.value })}
        >
          <option value="all">All Namespaces</option>
          {Object.keys(localeSchema).map(ns => (
            <option key={ns} value={ns}>{ns}</option>
          ))}
        </select>

        <select
          className="bg-[var(--bg-input)] border border-[var(--border)] rounded px-3 py-2 text-sm focus:outline-none focus:border-[var(--accent)]"
          value={filters.status}
          onChange={e => setFilters({ ...filters, status: e.target.value })}
        >
          <option value="all">All Statuses</option>
          <option value="complete">✅ Complete</option>
          <option value="partial">⚠️ Partial</option>
          <option value="missing">❌ Missing</option>
        </select>

        <div className="ml-auto flex gap-2">
            {LANGUAGES.map(lang => (
                <div key={`export-group-${lang}`} className="flex flex-col gap-1">
                    <button 
                        onClick={() => handleExportJSON(lang)}
                        className="px-3 py-1 bg-[var(--bg-card)] border border-[var(--border)] rounded text-xs hover:bg-[var(--bg-hover)]"
                    >
                        JSON {lang.toUpperCase()}
                    </button>
                    <button 
                        onClick={() => handleExportXLIFF(lang)}
                        className="px-3 py-1 bg-[var(--bg-card)] border border-[var(--border)] rounded text-xs hover:bg-[var(--bg-hover)]"
                    >
                        XLIFF {lang.toUpperCase()}
                    </button>
                </div>
            ))}
             <div className="flex flex-col gap-1 ml-2 border-l border-[var(--border)] pl-2">
                <label className="cursor-pointer px-3 py-1 bg-[var(--accent)] text-white rounded text-xs hover:bg-opacity-90 text-center">
                    Import JSON
                    <input type="file" accept=".json" onChange={(e) => handleImportJSON(e, 'it')} className="hidden" /> 
                    {/* Note: In a real app we'd ask which lang to import to, simplified here */}
                </label>
             </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-[var(--bg-surface)] rounded-lg shadow overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-[var(--bg-card)] text-[var(--text-secondary)] uppercase text-xs">
            <tr>
              <th className="px-4 py-3 border-b border-[var(--border)] w-1/5">Key</th>
              {LANGUAGES.map(lang => (
                <th key={lang} className="px-4 py-3 border-b border-[var(--border)] w-1/5">
                  {lang.toUpperCase()}
                </th>
              ))}
              <th className="px-4 py-3 border-b border-[var(--border)] w-20 text-center">Status</th>
            </tr>
          </thead>
          <tbody>
            {filteredKeys.map(key => {
                const status = getStatus(key);
                return (
                    <tr key={key} className="hover:bg-[var(--bg-hover)] transition-colors border-b border-[var(--border-subtle)]">
                        <td className="px-4 py-3 font-mono text-xs text-[var(--text-secondary)] break-all">
                            {key}
                            {history[key] && (
                                <button 
                                    onClick={() => setShowHistoryModal(key)}
                                    className="ml-2 text-[var(--accent)] hover:underline text-[10px]"
                                >
                                    (history)
                                </button>
                            )}
                        </td>
                        {LANGUAGES.map(lang => {
                            const val = getValue(lang, key);
                            const isOverridden = overrides[lang] && overrides[lang][key] !== undefined;
                            const isEditing = editingCell?.key === key && editingCell?.lang === lang;

                            return (
                                <td 
                                    key={`${key}-${lang}`} 
                                    className={`px-4 py-3 relative group ${!val ? 'bg-red-500/10' : ''}`}
                                    onClick={() => !isEditing && handleEditStart(key, lang, val)}
                                >
                                    {isEditing ? (
                                        <input
                                            autoFocus
                                            className="w-full bg-[var(--bg-input)] border border-[var(--accent)] rounded px-2 py-1 outline-none"
                                            value={editValue}
                                            onChange={e => setEditValue(e.target.value)}
                                            onKeyDown={e => {
                                                if (e.key === 'Enter') handleEditSave();
                                                if (e.key === 'Escape') handleEditCancel();
                                            }}
                                            onBlur={handleEditSave}
                                        />
                                    ) : (
                                        <div className="flex items-center justify-between">
                                            <span className="truncate max-w-[200px]" title={val}>{val}</span>
                                            {isOverridden && (
                                                <span 
                                                    className="text-[10px] bg-[var(--accent)] text-white px-1 rounded ml-1 cursor-pointer"
                                                    title="Modified locally. Click to restore original."
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        handleRestore(key, lang);
                                                    }}
                                                >
                                                    MOD
                                                </span>
                                            )}
                                        </div>
                                    )}
                                </td>
                            );
                        })}
                        <td className="px-4 py-3 text-center">
                            {status === 'complete' && '✅'}
                            {status === 'partial' && '⚠️'}
                            {status === 'missing' && '❌'}
                        </td>
                    </tr>
                );
            })}
          </tbody>
        </table>
        {filteredKeys.length === 0 && (
            <div className="p-8 text-center text-[var(--text-secondary)]">
                No keys found matching your filters.
            </div>
        )}
      </div>

      {/* History Modal */}
      {showHistoryModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-[var(--bg-surface)] p-6 rounded-lg shadow-xl max-w-lg w-full">
                <h3 className="text-lg font-bold mb-4">History: {showHistoryModal}</h3>
                <div className="space-y-4">
                    {history[showHistoryModal]?.map((entry, i) => (
                        <div key={i} className="border-b border-[var(--border)] pb-2 text-sm">
                            <div className="flex justify-between text-xs text-[var(--text-secondary)] mb-1">
                                <span>{new Date(entry.timestamp).toLocaleString()}</span>
                                <span className="uppercase">{entry.lang}</span>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                <div className="text-red-400 line-through">{entry.prevValue || '(empty)'}</div>
                                <div className="text-green-400">{entry.value}</div>
                            </div>
                        </div>
                    ))}
                    {(!history[showHistoryModal] || history[showHistoryModal].length === 0) && (
                        <p className="text-[var(--text-secondary)]">No history available.</p>
                    )}
                </div>
                <button 
                    onClick={() => setShowHistoryModal(null)}
                    className="mt-4 px-4 py-2 bg-[var(--bg-card)] rounded hover:bg-[var(--bg-hover)] w-full"
                >
                    Close
                </button>
            </div>
        </div>
      )}

      {/* Missing Keys Modal */}
      {showMissingModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-[var(--bg-surface)] p-6 rounded-lg shadow-xl max-w-lg w-full max-h-[80vh] flex flex-col">
                <h3 className="text-lg font-bold mb-4">Missing Keys: {showMissingModal.toUpperCase()}</h3>
                <div className="flex-1 overflow-y-auto space-y-2 pr-2">
                    {allKeys.filter(key => {
                        const val = getValue(showMissingModal, key);
                        return !val || val === '';
                    }).map(key => (
                        <div key={key} className="text-sm font-mono text-red-400 border-b border-[var(--border)] pb-1 flex justify-between">
                            <span>{key}</span>
                        </div>
                    ))}
                    {allKeys.filter(key => {
                        const val = getValue(showMissingModal, key);
                        return !val || val === '';
                    }).length === 0 && (
                        <p className="text-[var(--text-secondary)]">No missing keys! 🎉</p>
                    )}
                </div>
                <button 
                    onClick={() => setShowMissingModal(null)}
                    className="mt-4 px-4 py-2 bg-[var(--bg-card)] rounded hover:bg-[var(--bg-hover)] w-full"
                >
                    Close
                </button>
            </div>
        </div>
      )}
    </div>
  );
};

export default TranslationsAdmin;
