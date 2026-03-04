import React, { useState, useEffect } from 'react';
import { Search, X } from 'lucide-react';

const ThreadFilter = ({ onFilterChange, currentFilter, placeholder = "Cerca...", className = "mb-6" }) => {
    const [searchTerm, setSearchTerm] = useState(currentFilter || '');

    // Sync external reset (only when parent clears the filter)
    useEffect(() => {
        if (currentFilter === '' && searchTerm !== '') {
            setSearchTerm('');
        }
    }, [currentFilter]);

    // Debounce logic
    useEffect(() => {
        const timer = setTimeout(() => {
            onFilterChange(searchTerm);
        }, 300);

        return () => clearTimeout(timer);
    }, [searchTerm, onFilterChange]);

    const handleReset = () => {
        setSearchTerm('');
        onFilterChange('');
    };

    return (
        <div className={`relative ${className}`}>
            <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Search size={18} className="text-[var(--text-muted)]" />
                </div>
                <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder={placeholder}
                    className="block w-full pl-10 pr-10 py-2.5 bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-full text-[var(--text-primary)] placeholder-[var(--text-muted)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)] focus:border-[var(--accent-soft)] transition-all duration-200"
                />
                {searchTerm && (
                    <button
                        onClick={handleReset}
                        className="absolute inset-y-0 right-0 pr-3 flex items-center text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                        aria-label="Reset filtri"
                    >
                        <X size={18} />
                    </button>
                )}
            </div>
        </div>
    );
};

export default ThreadFilter;
