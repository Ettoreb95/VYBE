// Page Analysis Utility
// Esegue controlli di base su SEO, Accessibilità, Prestazioni e Contenuto

export const analyzePage = () => {
    const issues = [];
    const suggestions = [];
    const metrics = {
        images: 0,
        links: 0,
        headings: 0,
        paragraphs: 0,
        interactiveElements: 0,
        scripts: 0,
    };

    // 1. Analisi Struttura e SEO
    const title = document.title;
    if (!title || title.length < 10) {
        issues.push({
            category: 'SEO',
            severity: 'high',
            message: 'Titolo della pagina mancante o troppo corto (< 10 caratteri).',
            element: 'document.title'
        });
        suggestions.push({
            category: 'SEO',
            action: 'Aggiungi un titolo descrittivo e ricco di parole chiave.'
        });
    }

    const metaDesc = document.querySelector('meta[name="description"]');
    if (!metaDesc || !metaDesc.content || metaDesc.content.length < 50) {
        issues.push({
            category: 'SEO',
            severity: 'medium',
            message: 'Meta description mancante o troppo breve.',
            element: 'meta[name="description"]'
        });
        suggestions.push({
            category: 'SEO',
            action: 'Aggiungi una meta description di almeno 50-160 caratteri per migliorare il CTR.'
        });
    }

    const h1s = document.querySelectorAll('h1');
    metrics.headings = document.querySelectorAll('h1, h2, h3, h4, h5, h6').length;
    
    if (h1s.length === 0) {
        issues.push({
            category: 'SEO',
            severity: 'high',
            message: 'Nessun tag H1 trovato nella pagina.',
            element: 'h1'
        });
        suggestions.push({
            category: 'SEO',
            action: 'Ogni pagina dovrebbe avere un unico tag H1 principale.'
        });
    } else if (h1s.length > 1) {
        issues.push({
            category: 'SEO',
            severity: 'medium',
            message: 'Trovati più tag H1. È consigliato averne solo uno per pagina.',
            element: 'h1'
        });
    }

    // 2. Analisi Accessibilità (A11y)
    const images = document.querySelectorAll('img');
    metrics.images = images.length;
    
    images.forEach((img, index) => {
        if (!img.alt || img.alt.trim() === '') {
            issues.push({
                category: 'Accessibility',
                severity: 'high',
                message: `Immagine #${index + 1} senza attributo 'alt'.`,
                element: img.src || 'image'
            });
            suggestions.push({
                category: 'Accessibility',
                action: 'Aggiungi descrizioni alternative (alt text) a tutte le immagini significative.'
            });
        }
    });

    const buttons = document.querySelectorAll('button');
    metrics.interactiveElements += buttons.length;
    
    buttons.forEach((btn, index) => {
        const text = btn.innerText || btn.getAttribute('aria-label') || btn.title;
        if (!text || text.trim() === '') {
            issues.push({
                category: 'Accessibility',
                severity: 'high',
                message: `Bottone #${index + 1} senza testo accessibile o aria-label.`,
                element: btn.className || 'button'
            });
        }
    });

    const links = document.querySelectorAll('a');
    metrics.links = links.length;
    metrics.interactiveElements += links.length;

    links.forEach((link, index) => {
        const text = link.innerText || link.getAttribute('aria-label');
        if (!text || text.trim() === '' || text.toLowerCase() === 'clicca qui') {
            issues.push({
                category: 'Accessibility',
                severity: 'medium',
                message: `Link #${index + 1} con testo non descrittivo o vuoto.`,
                element: link.href || 'link'
            });
        }
    });

    // 3. Analisi Contenuto e Leggibilità (Basic NLP approximation)
    const paragraphs = document.querySelectorAll('p');
    metrics.paragraphs = paragraphs.length;
    let totalWords = 0;
    let totalSentences = 0;
    let totalSyllables = 0;
    
    paragraphs.forEach(p => {
        const text = p.innerText;
        if (!text.trim()) return;

        const words = text.trim().split(/\s+/);
        totalWords += words.length;
        
        // Stima frasi (split by . ! ?)
        const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
        totalSentences += sentences.length;

        // Stima sillabe (molto approssimativa: count vowels)
        words.forEach(w => {
            const vowels = w.match(/[aeiouàèìòù]/gi);
            totalSyllables += vowels ? vowels.length : 1;
        });

        if (words.length > 300) { // Paragrafi molto lunghi
            issues.push({
                category: 'Content',
                severity: 'low',
                message: 'Paragrafo molto lungo rilevato. Potrebbe essere difficile da leggere.',
                element: text.substring(0, 20) + '...'
            });
        }
    });

    // Flesch Reading Ease (adattato)
    // 206.835 - 1.015 * (total words / total sentences) - 84.6 * (total syllables / total words)
    let readingScore = 0;
    if (totalWords > 0 && totalSentences > 0) {
        const avgWordsPerSentence = totalWords / totalSentences;
        const avgSyllablesPerWord = totalSyllables / totalWords;
        readingScore = 206.835 - (1.015 * avgWordsPerSentence) - (84.6 * avgSyllablesPerWord);
        metrics.readabilityScore = Math.round(readingScore);
        
        if (readingScore < 50) {
            issues.push({
                category: 'Content',
                severity: 'medium',
                message: `Leggibilità bassa (Score: ${Math.round(readingScore)}). Testo complesso.`,
                element: 'Flesch Score'
            });
            suggestions.push({
                category: 'Content',
                action: 'Semplifica il linguaggio usando frasi più brevi e parole comuni.'
            });
        }
    }

    if (totalWords < 200 && metrics.images < 2) {
        suggestions.push({
            category: 'Content',
            action: 'Il contenuto della pagina sembra scarso. Considera di aggiungere più testo o media per coinvolgere l\'utente.'
        });
    }

    // 4. Analisi Performance (Simulata/Inferred)
    metrics.scripts = document.querySelectorAll('script').length;
    if (metrics.scripts > 15) {
        issues.push({
            category: 'Performance',
            severity: 'medium',
            message: 'Alto numero di script rilevati (>15). Potrebbe impattare il caricamento.',
            element: 'scripts'
        });
    }

    const largeImages = Array.from(images).filter(img => img.naturalWidth > 1920);
    if (largeImages.length > 0) {
         issues.push({
            category: 'Performance',
            severity: 'medium',
            message: `${largeImages.length} immagini molto grandi (>1920px) rilevate.`,
            element: 'images'
        });
        suggestions.push({
            category: 'Performance',
            action: 'Ottimizza e ridimensiona le immagini per il web (WebP, dimensioni appropriate).'
        });
    }

    // 5. Analisi Responsive (Viewport check)
    const metaViewport = document.querySelector('meta[name="viewport"]');
    if (!metaViewport) {
        issues.push({
            category: 'Mobile',
            severity: 'critical',
            message: 'Meta tag viewport mancante. La pagina non sarà responsive su mobile.',
            element: 'meta[name="viewport"]'
        });
    }

    // Calcolo Score Semplificato (0-100)
    let score = 100;
    score -= issues.filter(i => i.severity === 'critical').length * 20;
    score -= issues.filter(i => i.severity === 'high').length * 10;
    score -= issues.filter(i => i.severity === 'medium').length * 5;
    score -= issues.filter(i => i.severity === 'low').length * 2;
    score = Math.max(0, score);

    return {
        score,
        metrics,
        issues: [...new Set(issues.map(JSON.stringify))].map(JSON.parse), // Deduplica
        suggestions: [...new Set(suggestions.map(JSON.stringify))].map(JSON.parse),
        timestamp: new Date().toISOString()
    };
};
