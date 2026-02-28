/**
 * FeedManager - Modulo condiviso per la gestione dei feed
 * Gestisce la logica di lettura/scrittura su localStorage e il rendering dei post.
 */
class FeedManager {
    constructor() {
        this.dbKey = 'ep-posts-db';
        this.metricsKey = 'ep-user-metrics';
        this.initDB();
    }

    /**
     * Inizializza il database nel localStorage se vuoto.
     * Crea 10 post di esempio realistici.
     */
    initDB() {
        if (!localStorage.getItem(this.dbKey)) {
            const samplePosts = [
                {
                    id: 1,
                    author: "Marco Rossi",
                    authorId: "user_101",
                    authorBadge: 3, // Esperto
                    content: "Abbiamo appena completato l'installazione della nuova microgrid a Milano. Efficienza aumentata del 15%! ⚡ #microgrid #energia",
                    topic: "microgrid",
                    timestamp: Date.now() - 3600000, // 1 ora fa
                    vybeCount: 45,
                    vybes: [],
                    contribs: [],
                    ispiras: []
                },
                {
                    id: 2,
                    author: "Giulia Bianchi",
                    authorId: "user_102",
                    authorBadge: 2, // Qualificato
                    content: "Grande sessione di brainstorming con il team oggi. Nuove idee per il fintech sostenibile. 💡 #fintech #team",
                    topic: "fintech",
                    timestamp: Date.now() - 7200000, // 2 ore fa
                    vybeCount: 28,
                    vybes: [],
                    contribs: [],
                    ispiras: []
                },
                {
                    id: 3,
                    author: "Luca Verdi",
                    authorId: "user_103",
                    authorBadge: 4, // Riferimento
                    content: "Analisi dei dati energetici del Q1 completata. I risultati sono promettenti per il prossimo trimestre. 📊 #data #energy",
                    topic: "microgrid",
                    timestamp: Date.now() - 86400000, // 1 giorno fa
                    vybeCount: 120,
                    vybes: [],
                    contribs: [],
                    ispiras: []
                },
                {
                    id: 4,
                    author: "Sofia Neri",
                    authorId: "user_104",
                    authorBadge: 1, // Base
                    content: "Primo giorno nel team! Entusiasta di imparare tutto sulle smart grid. 👋 #newjoiner #team",
                    topic: "team",
                    timestamp: Date.now() - 172800000, // 2 giorni fa
                    vybeCount: 15,
                    vybes: [],
                    contribs: [],
                    ispiras: []
                },
                {
                    id: 5,
                    author: "Alessandro Gialli",
                    authorId: "user_105",
                    authorBadge: 3, // Esperto
                    content: "La blockchain può rivoluzionare il trading energetico peer-to-peer. Ecco perché... 🔗 #blockchain #fintech",
                    topic: "fintech",
                    timestamp: Date.now() - 259200000, // 3 giorni fa
                    vybeCount: 67,
                    vybes: [],
                    contribs: [],
                    ispiras: []
                },
                {
                    id: 6,
                    author: "Elena Blu",
                    authorId: "user_106",
                    authorBadge: 2, // Qualificato
                    content: "Ottimizzazione dei sistemi di storage: ridotto il tempo di latenza del 20%. 🔋 #tech #microgrid",
                    topic: "microgrid",
                    timestamp: Date.now() - 345600000, // 4 giorni fa
                    vybeCount: 33,
                    vybes: [],
                    contribs: [],
                    ispiras: []
                },
                {
                    id: 7,
                    author: "Roberto Viola",
                    authorId: "user_107",
                    authorBadge: 4, // Riferimento
                    content: "Condivido le slide della presentazione di ieri sulla resilienza delle infrastrutture. 📂 #knowledge #team",
                    topic: "team",
                    timestamp: Date.now() - 432000000, // 5 giorni fa
                    vybeCount: 95,
                    vybes: [],
                    contribs: [],
                    ispiras: []
                },
                {
                    id: 8,
                    author: "Francesca Rosa",
                    authorId: "user_108",
                    authorBadge: 2, // Qualificato
                    content: "Nuova normativa EU sulle rinnovabili: cosa cambia per noi? 📜 #legal #fintech",
                    topic: "fintech",
                    timestamp: Date.now() - 518400000, // 6 giorni fa
                    vybeCount: 41,
                    vybes: [],
                    contribs: [],
                    ispiras: []
                },
                {
                    id: 9,
                    author: "Davide Marrone",
                    authorId: "user_109",
                    authorBadge: 1, // Base
                    content: "Qualcuno ha esperienza con l'integrazione API di SolarEdge? Ho bisogno di un consiglio. ☀️ #dev #microgrid",
                    topic: "microgrid",
                    timestamp: Date.now() - 604800000, // 7 giorni fa
                    vybeCount: 8,
                    vybes: [],
                    contribs: [],
                    ispiras: []
                },
                {
                    id: 10,
                    author: "Chiara Turchese",
                    authorId: "user_110",
                    authorBadge: 3, // Esperto
                    content: "Retrospettiva dello sprint: ottima collaborazione su task complessi. Avanti così! 🚀 #agile #team",
                    topic: "team",
                    timestamp: Date.now() - 691200000, // 8 giorni fa
                    vybeCount: 52,
                    vybes: [],
                    contribs: [],
                    ispiras: []
                }
            ];
            this.savePosts(samplePosts);
            console.log('FeedManager: DB inizializzato con sample data.');
        }

        if (!localStorage.getItem(this.metricsKey)) {
            const initialMetrics = {
                current_user: { vybes: 0, contribs: 0, ispiras: 0 }
            };
            localStorage.setItem(this.metricsKey, JSON.stringify(initialMetrics));
        }

        // Inserisci stili CSS per Vybe
        this.injectStyles();
    }

    /**
     * Inietta CSS necessario per il sistema Vybe
     */
    injectStyles() {
        if (document.getElementById('vybe-styles')) return;
        const style = document.createElement('style');
        style.id = 'vybe-styles';
        style.textContent = `
            .vybe-dropdown {
                display: none;
                position: absolute;
                bottom: 100%;
                left: 0;
                background: white;
                border: 1px solid #e5e7eb;
                border-radius: 0.5rem;
                box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06);
                padding: 0.5rem;
                width: 200px;
                z-index: 50;
                transform-origin: bottom left;
                animation: slideDown 0.2s ease-out forwards;
            }
            .vybe-dropdown.active {
                display: block;
            }
            @keyframes slideDown {
                from { opacity: 0; transform: scaleY(0.95); }
                to { opacity: 1; transform: scaleY(1); }
            }
            .vybe-option {
                display: flex;
                align-items: center;
                gap: 0.5rem;
                padding: 0.5rem;
                width: 100%;
                text-align: left;
                font-size: 0.875rem;
                color: #374151;
                border-radius: 0.25rem;
                transition: background-color 0.1s;
            }
            .vybe-option:hover {
                background-color: #f3f4f6;
            }
            .vybe-container {
                position: relative;
            }
            .contrib-overlay {
                position: fixed;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                background: rgba(0, 0, 0, 0.5);
                backdrop-filter: blur(4px);
                z-index: 100;
                display: flex;
                align-items: center;
                justify-content: center;
                opacity: 0;
                transition: opacity 0.2s;
            }
            .contrib-overlay.active {
                opacity: 1;
            }
            .contrib-modal {
                background: white;
                border-radius: 0.75rem;
                width: 90%;
                max-width: 500px;
                padding: 1.5rem;
                box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04);
                transform: scale(0.95);
                transition: transform 0.2s;
            }
            .contrib-overlay.active .contrib-modal {
                transform: scale(1);
            }
            .toast-success {
                position: fixed;
                bottom: 20px;
                right: 20px;
                background: #10B981;
                color: white;
                padding: 1rem 1.5rem;
                border-radius: 0.5rem;
                box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1);
                z-index: 200;
                display: flex;
                align-items: center;
                gap: 0.5rem;
                animation: slideUp 0.3s ease-out;
            }
            @keyframes slideUp {
                from { transform: translateY(100%); opacity: 0; }
                to { transform: translateY(0); opacity: 1; }
            }
            .ispira-overlay {
                position: fixed;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                background: rgba(0,0,0,0.5);
                backdrop-filter: blur(4px);
                z-index: 999;
                display: flex;
                align-items: center;
                justify-content: center;
                opacity: 0;
                transition: opacity 0.2s;
            }
            .ispira-overlay.active {
                opacity: 1;
            }
            .ispira-confirm-dialog {
                background: white;
                padding: 2rem;
                border-radius: 1rem;
                box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
                width: 90%;
                max-width: 400px;
                text-align: center;
                transform: scale(0.95);
                transition: transform 0.2s;
            }
            .ispira-overlay.active .ispira-confirm-dialog {
                transform: scale(1);
            }
            .ispira-badge {
                font-size: 0.75rem;
                color: #6B7280;
                display: flex;
                align-items: center;
                gap: 0.25rem;
                margin-top: -2px;
            }
        `;
        document.head.appendChild(style);
        
        // Listener globale per chiudere dropdown
        document.addEventListener('click', (e) => {
            if (!e.target.closest('.vybe-container')) {
                document.querySelectorAll('.vybe-dropdown.active').forEach(el => {
                    el.classList.remove('active');
                    el.setAttribute('aria-expanded', 'false');
                });
            }
        });
        
        // Listener globale per ESC key (chiude modali)
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                this.closeContribModal();
            }
        });
    }

    /**
     * Legge i post dal localStorage.
     * @returns {Array} Array di oggetti post.
     */
    getPosts() {
        const posts = localStorage.getItem(this.dbKey);
        return posts ? JSON.parse(posts) : [];
    }

    /**
     * Salva l'array di post nel localStorage.
     * @param {Array} posts - Array di oggetti post da salvare.
     */
    savePosts(posts) {
        localStorage.setItem(this.dbKey, JSON.stringify(posts));
    }

    /**
     * Ordina i post per rilevanza.
     * Score = vybeCount * (authorBadge + 1)
     * @param {Array} posts - Array di post da ordinare.
     * @returns {Array} Array ordinato.
     */
    sortByRelevance(posts) {
        return [...posts].sort((a, b) => {
            // Usa effectiveVybeCount se disponibile (dopo syncIspiraCascade)
            const countA = a.effectiveVybeCount !== undefined ? a.effectiveVybeCount : (a.vybeCount || 0);
            const countB = b.effectiveVybeCount !== undefined ? b.effectiveVybeCount : (b.vybeCount || 0);
            
            const scoreA = countA * ((a.authorBadge || 1) + 1);
            const scoreB = countB * ((b.authorBadge || 1) + 1);
            return scoreB - scoreA;
        });
    }

    /**
     * Ordina i post per data (più recenti prima).
     * @param {Array} posts - Array di post da ordinare.
     * @returns {Array} Array ordinato.
     */
    sortByRecent(posts) {
        return [...posts].sort((a, b) => b.timestamp - a.timestamp);
    }

    /**
     * Filtra i post per argomento.
     * @param {Array} posts - Array di post.
     * @param {String} topic - Argomento da filtrare (opzionale).
     * @returns {Array} Array filtrato.
     */
    filterByTopic(posts, topic) {
        if (!topic || topic === 'all') return posts;
        return posts.filter(post => post.topic && post.topic.toLowerCase() === topic.toLowerCase());
    }

    /**
     * Sincronizza i contatori (Vybe, Contrib, Ispira) in modalità cascade.
     * I post ispirati contribuiscono ai contatori del post originale.
     * @param {Array} posts - Array di post (reference).
     */
    syncIspiraCascade(posts) {
        // 1. Reset contatori effettivi al valore locale
        posts.forEach(p => {
            // Usa vybeCount salvato come base (include vybes + boost ispiras)
            p.effectiveVybeCount = p.vybeCount || 0;
            p.effectiveContribCount = p.contribs ? p.contribs.length : 0;
            p.effectiveIspiraCount = p.ispiras ? p.ispiras.length : 0;
        });

        // 2. Mappa dipendenze: OriginalPostId -> [InspiredPost1, InspiredPost2, ...]
        const childrenMap = new Map();
        posts.forEach(p => {
            if (p.isIspirato && p.originalPostId) {
                if (!childrenMap.has(p.originalPostId)) childrenMap.set(p.originalPostId, []);
                childrenMap.get(p.originalPostId).push(p);
            }
        });

        // 3. Calcolo ricorsivo con memoization
        const cache = new Map();
        
        const calculateTotals = (post) => {
            if (cache.has(post.id)) return cache.get(post.id);

            let v = post.effectiveVybeCount; // Base value
            let c = post.effectiveContribCount;
            let i = post.effectiveIspiraCount;

            const children = childrenMap.get(post.id) || [];
            children.forEach(child => {
                const childTotals = calculateTotals(child);
                v += childTotals.v;
                c += childTotals.c;
                i += childTotals.i;
            });

            const result = { v, c, i };
            cache.set(post.id, result);
            return result;
        };

        // 4. Applica i totali calcolati
        posts.forEach(p => {
            const totals = calculateTotals(p);
            p.effectiveVybeCount = totals.v;
            p.effectiveContribCount = totals.c;
            p.effectiveIspiraCount = totals.i;
        });
    }

    /**
     * Renderizza i post consigliati nella sidebar.
     * @param {String} containerId - ID del container.
     */
    renderRecommended(containerId) {
        const container = document.getElementById(containerId);
        if (!container) return;

        const posts = this.getPosts();
        
        // Sync Cascade per avere i contatori aggiornati
        this.syncIspiraCascade(posts);
        
        // Ordina per Vybe count decrescente (rilevanza)
        const recommended = this.sortByRelevance(posts).slice(0, 5);

        if (recommended.length === 0) {
            container.innerHTML = '<p class="text-sm text-gray-500 p-2">Nessun consiglio al momento.</p>';
            return;
        }

        container.innerHTML = recommended.map(post => `
            <div class="mb-3 pb-3 border-b border-gray-100 last:border-0 last:pb-0">
                <a href="#" class="block font-medium text-gray-800 hover:text-blue-600 text-sm mb-1 line-clamp-2" onclick="document.querySelector('.post-card[data-id=\\'${post.id}\\']').scrollIntoView({behavior: 'smooth'}); return false;">
                    ${post.content}
                </a>
                <div class="flex justify-between items-center text-xs text-gray-500">
                    <span>${post.author}</span>
                    <span class="flex items-center gap-1 bg-gray-50 px-2 py-0.5 rounded-full">
                        ⚡ ${post.vybeCount || 0}
                    </span>
                </div>
            </div>
        `).join('');
    }

    /**
     * Genera l'HTML del feed all'interno del container specificato.
     * @param {String} containerId - ID dell'elemento DOM contenitore.
     * @param {String} filter - Tipo di ordinamento ('relevance', 'recent'). Default: 'relevance'.
     * @param {String} topic - Argomento per il filtro. Default: null.
     */
    renderPosts(containerId, filter = 'relevance', topic = null) {
        const container = document.getElementById(containerId);
        if (!container) {
            console.error(`FeedManager: Container #${containerId} non trovato.`);
            return;
        }

        let posts = this.getPosts();

        // Sync Cascade prima di ogni render
        this.syncIspiraCascade(posts);

        // Filtra
        posts = this.filterByTopic(posts, topic);

        // Ordina
        if (filter === 'recent') {
            posts = this.sortByRecent(posts);
        } else {
            posts = this.sortByRelevance(posts);
        }

        // Genera HTML
        if (posts.length === 0) {
            container.innerHTML = `
                <div class="p-8 text-center text-gray-500" role="alert">
                    <p>Nessun post trovato per questo argomento.</p>
                </div>
            `;
            return;
        }

        container.innerHTML = posts.map(post => this.postHTML(post)).join('');
        this.attachVybeListeners(containerId);
    }

    /**
     * Attacca i listener per i dropdown Vybe.
     * @param {String} containerId - ID del container.
     */
    attachVybeListeners(containerId) {
        const container = document.getElementById(containerId);
        container.querySelectorAll('.vybe-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const postId = parseInt(btn.dataset.id);
                this.openVybeDropdown(postId);
            });
        });

        container.querySelectorAll('.vybe-option-btn').forEach(opt => {
            opt.addEventListener('click', (e) => {
                e.stopPropagation();
                const postId = parseInt(opt.dataset.id);
                const type = opt.dataset.type;
                this.handleVybe(postId, type);
            });
        });

        container.querySelectorAll('.contrib-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const postId = parseInt(btn.dataset.id);
                this.openContribModal(postId);
            });
        });

        // Listener per bottoni Ispira
        container.querySelectorAll('.ispira-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const postId = parseInt(btn.dataset.id);
                this.handleIspira(postId);
            });
        });

        container.querySelectorAll('.toggle-contribs-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const postId = parseInt(btn.dataset.id);
                this.toggleContribs(postId);
            });
        });
    }

    /**
     * Chiude il modal contributi e ripristina il focus.
     */
    closeContribModal() {
        const overlay = document.querySelector('.contrib-overlay');
        if (overlay) {
            overlay.classList.remove('active');
            setTimeout(() => overlay.remove(), 200);
        }
        if (this.lastFocusedElement) {
            this.lastFocusedElement.focus();
            this.lastFocusedElement = null;
        }
    }

    /**
     * Apre il modal per aggiungere un contributo.
     * @param {Number} postId - ID del post.
     */
    openContribModal(postId) {
        this.lastFocusedElement = document.activeElement;

        // Rimuovi eventuali modali esistenti
        const existing = document.querySelector('.contrib-overlay');
        if (existing) existing.remove();

        const posts = this.getPosts();
        const post = posts.find(p => p.id === postId);
        if (!post) return;

        const overlay = document.createElement('div');
        overlay.className = 'contrib-overlay';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.innerHTML = `
            <div class="contrib-modal" role="document">
                <header class="flex justify-between items-center mb-4">
                    <h3 class="text-lg font-bold text-gray-800">Contribuisci</h3>
                    <button class="text-gray-400 hover:text-gray-600 close-modal-btn" aria-label="Chiudi">
                        <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                    </button>
                </header>
                
                <div class="mb-4 text-sm text-gray-600 bg-gray-50 p-3 rounded">
                    Stai contribuendo al post di <strong>${post.author}</strong>
                </div>

                <div class="mb-4">
                    <label class="block text-sm font-medium text-gray-700 mb-1">Categoria Contributo</label>
                    <select id="contrib-cat-${postId}" class="w-full border border-gray-300 rounded-md p-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500">
                        <option value="integrazione">🔍 Integrazione tecnica</option>
                        <option value="visione">⚖️ Visione alternativa</option>
                        <option value="domanda">❓ Domanda professionale</option>
                        <option value="fonte">📎 Fonte o riferimento</option>
                    </select>
                </div>

                <div class="mb-4">
                    <label class="block text-sm font-medium text-gray-700 mb-1">Il tuo contributo</label>
                    <textarea id="contrib-text-${postId}" class="w-full border border-gray-300 rounded-md p-2 text-sm h-32 focus:ring-2 focus:ring-blue-500 focus:border-blue-500" placeholder="Scrivi un contributo costruttivo... (min 20 caratteri)"></textarea>
                    <div class="flex justify-between text-xs text-gray-500 mt-1">
                        <span id="char-count-${postId}">0/500</span>
                        <span>Max 500 caratteri</span>
                    </div>
                </div>

                <div class="flex justify-end gap-3">
                    <button class="px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-md transition-colors cancel-modal-btn">Annulla</button>
                    <button class="px-4 py-2 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors shadow-sm" id="submit-contrib-${postId}">Invia Contributo</button>
                </div>
            </div>
        `;

        document.body.appendChild(overlay);

        // Animazione ingresso
        requestAnimationFrame(() => {
            overlay.classList.add('active');
            const textarea = document.getElementById(`contrib-text-${postId}`);
            textarea.focus();
        });

        // Focus Trap
        overlay.addEventListener('keydown', (e) => {
            if (e.key === 'Tab') {
                const focusable = overlay.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
                if (focusable.length === 0) return;

                const first = focusable[0];
                const last = focusable[focusable.length - 1];

                if (e.shiftKey) {
                    if (document.activeElement === first) {
                        e.preventDefault();
                        last.focus();
                    }
                } else {
                    if (document.activeElement === last) {
                        e.preventDefault();
                        first.focus();
                    }
                }
            }
        });

        // Listeners chiusura
        overlay.querySelector('.close-modal-btn').addEventListener('click', () => this.closeContribModal());
        overlay.querySelector('.cancel-modal-btn').addEventListener('click', () => this.closeContribModal());

        // Listener conteggio caratteri
        const textarea = document.getElementById(`contrib-text-${postId}`);
        const counter = document.getElementById(`char-count-${postId}`);
        textarea.addEventListener('input', () => {
            const len = textarea.value.length;
            counter.textContent = `${len}/500`;
            if (len > 500) counter.classList.add('text-red-500');
            else counter.classList.remove('text-red-500');
        });

        // Listener invio
        document.getElementById(`submit-contrib-${postId}`).addEventListener('click', () => {
            this.handleContrib(postId);
        });
    }

    /**
     * Valida e salva il contributo.
     * @param {Number} postId - ID del post.
     */
    handleContrib(postId) {
        const cat = document.getElementById(`contrib-cat-${postId}`).value;
        const text = document.getElementById(`contrib-text-${postId}`).value.trim();
        const currentUser = 'current_user'; // Mock user
        const userId = 'current_user_id';   // Mock ID

        // Validazione lunghezza
        if (text.length < 20) {
            alert("Il contributo deve essere di almeno 20 caratteri.");
            return;
        }
        if (text.length > 500) {
            alert("Il contributo non può superare i 500 caratteri.");
            return;
        }

        // Filtro offese
        const validation = this.isValidContrib(text);
        if (!validation.valid) {
            alert(validation.reason);
            // Log moderazione
            const logKey = 'ep-moderation-log';
            const logs = JSON.parse(localStorage.getItem(logKey)) || [];
            logs.push({
                timestamp: Date.now(),
                user: currentUser,
                text: text,
                reason: validation.reason
            });
            localStorage.setItem(logKey, JSON.stringify(logs));
            return;
        }

        // Recupera post e salva
        const posts = this.getPosts();
        const postIndex = posts.findIndex(p => p.id === postId);
        if (postIndex === -1) return;

        const post = posts[postIndex];
        if (!post.contribs) post.contribs = [];
        
        const newContrib = {
            id: Date.now(),
            cat: cat,
            text: text,
            user: currentUser,
            userId: userId,
            timestamp: Date.now()
        };
        
        post.contribs.push(newContrib);
        
        // Aggiorna metriche utente corrente (chi contribuisce)
        this.updateUserMetrics(userId, 'contribs', 1);

        this.savePosts(posts);

        // Chiudi modal e mostra toast
        this.closeContribModal();
        this.showToast("Contributo aggiunto ✓");

        // Refresh UI
        const card = document.querySelector(`article[data-id="${postId}"]`);
        if (card) {
            const containerId = card.parentElement.id;
            this.renderPosts(containerId); 
            // Mostra i contributi appena aggiornati
            this.toggleContribs(postId);
        }
    }

    /**
     * Verifica se il testo del contributo è valido (no insulti).
     * @param {String} text - Testo da validare.
     * @returns {Object} { valid: boolean, reason: string }
     */
    isValidContrib(text) {
        // Regex base per insulti comuni (espandibile)
        const insults = /\b(idiot[ae]|stupido|cretino|imbecille|scemo|coglione)\b/gi;
        
        if (insults.test(text)) {
            return { valid: false, reason: "Contributo non conforme agli standard della piattaforma (linguaggio offensivo rilevato)." };
        }
        
        return { valid: true };
    }

    /**
     * Mostra un toast di notifica.
     * @param {String} message - Messaggio da mostrare.
     */
    showToast(message) {
        const toast = document.createElement('div');
        toast.className = 'toast-success';
        toast.innerHTML = `
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path></svg>
            <span>${message}</span>
        `;
        document.body.appendChild(toast);
        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateY(100%)';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }

    /**
     * Apre/Chiude il dropdown Vybe per un post specifico.
     * @param {Number} postId - ID del post.
     */
    openVybeDropdown(postId) {
        // Chiudi altri dropdown aperti
        document.querySelectorAll('.vybe-dropdown.active').forEach(el => {
            if (el.id !== `vybe-dropdown-${postId}`) {
                el.classList.remove('active');
                el.setAttribute('aria-expanded', 'false');
            }
        });

        const dropdown = document.getElementById(`vybe-dropdown-${postId}`);
        if (dropdown) {
            const isExpanded = dropdown.classList.contains('active');
            if (isExpanded) {
                dropdown.classList.remove('active');
                dropdown.setAttribute('aria-expanded', 'false');
            } else {
                dropdown.classList.add('active');
                dropdown.setAttribute('aria-expanded', 'true');
            }
        }
    }

    /**
     * Gestisce l'azione di dare un Vybe.
     * @param {Number} postId - ID del post.
     * @param {String} type - Tipo di Vybe (utile, confermo, conforme, testato).
     */
    handleVybe(postId, type) {
        const posts = this.getPosts();
        const postIndex = posts.findIndex(p => p.id === postId);
        
        if (postIndex === -1) return;
        
        const post = posts[postIndex];
        const currentUser = 'current_user'; // In futuro: this.getCurrentUser()

        // Check duplicati
        if (post.vybes && post.vybes.some(v => v.user === currentUser)) {
            alert("Hai già dato un Vybe a questo post!");
            this.openVybeDropdown(postId); // Chiudi
            return;
        }

        // Aggiungi Vybe
        if (!post.vybes) post.vybes = [];
        post.vybes.push({
            user: currentUser,
            type: type,
            timestamp: Date.now()
        });
        post.vybeCount = (post.vybeCount || 0) + 1;

        // Aggiorna metriche dell'autore
        this.updateUserMetrics(post.authorId, 'vybes', 1);

        // Salva e aggiorna UI
        this.savePosts(posts);
        
        // Ricarica solo il post specifico o tutto il feed?
        // Per semplicità ricarichiamo tutto il feed per aggiornare badge e ordinamento
        // In una SPA reale aggiorneremmo solo il DOM locale
        // Qui, per semplicità, ricarichiamo la pagina o richiamiamo render
        // Cerchiamo il container genitore per fare re-render
        const card = document.querySelector(`article[data-id="${postId}"]`);
        if (card) {
            const containerId = card.parentElement.id;
            this.renderPosts(containerId); 
        }
    }

    /**
     * Gestisce l'azione di Ispira (condivisione culturale).
     * @param {Number} postId - ID del post originale.
     */
    handleIspira(postId) {
        const posts = this.getPosts();
        const post = posts.find(p => p.id === postId);
        if (!post) return;

        const currentUser = 'current_user';
        const userId = 'current_user_id';

        // Vincolo: non puoi ispirare il tuo post
        if (post.authorId === userId) {
            alert("Non puoi 'Ispirare' un tuo contenuto. L'ispirazione viene dagli altri.");
            return;
        }

        // Vincolo: una sola volta
        if (post.ispiras && post.ispiras.some(i => i.user === currentUser)) {
            alert("Hai già portato questo contenuto nel tuo spazio.");
            return;
        }

        // Dialog conferma
        const overlay = document.createElement('div');
        overlay.className = 'ispira-overlay';
        overlay.innerHTML = `
            <div class="ispira-confirm-dialog">
                <h3 class="text-xl font-bold text-gray-800 mb-2">✨ Ispirazione</h3>
                <p class="text-gray-600 mb-6 leading-relaxed">
                    Stai portando questo contenuto nel tuo spazio.<br>
                    Rappresenterà anche te e i valori in cui credi.
                </p>
                <div class="flex gap-3 justify-center">
                    <button class="px-5 py-2 text-gray-500 hover:bg-gray-100 rounded-lg transition-colors cancel-ispira">
                        Annulla
                    </button>
                    <button class="px-5 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 shadow-lg transition-transform transform hover:scale-105 confirm-ispira">
                        Conferma
                    </button>
                </div>
            </div>
        `;
        document.body.appendChild(overlay);

        // Animazione
        requestAnimationFrame(() => overlay.classList.add('active'));

        // Listeners Dialog
        const close = () => {
            overlay.classList.remove('active');
            setTimeout(() => overlay.remove(), 200);
        };

        overlay.querySelector('.cancel-ispira').addEventListener('click', close);
        overlay.querySelector('.confirm-ispira').addEventListener('click', () => {
            this.createIspiraPost(post, userId, currentUser);
            close();
            this.showToast("Contenuto aggiunto al tuo spazio ✨");
            
            // Aggiorna UI
            const card = document.querySelector(`article[data-id="${postId}"]`);
            if (card) {
                const containerId = card.parentElement.id;
                this.renderPosts(containerId);
            }
        });
    }

    /**
     * Crea il post ispirato e aggiorna l'originale.
     */
    createIspiraPost(originalPost, userId, userName) {
        const posts = this.getPosts();
        
        // 1. Aggiorna originale
        const originalIndex = posts.findIndex(p => p.id === originalPost.id);
        if (originalIndex === -1) return;
        
        if (!posts[originalIndex].ispiras) posts[originalIndex].ispiras = [];
        posts[originalIndex].ispiras.push({
            user: userName,
            userId: userId,
            timestamp: Date.now()
        });
        
        // Boost Vybe simbolico
        posts[originalIndex].vybeCount = (posts[originalIndex].vybeCount || 0) + 1;
        
        // Aggiorna badge autore originale
        this.updateUserMetrics(originalPost.authorId, 'ispiras', 0); // Trigger ricalcolo badge
        // Nota: non aggiungo punti diretti qui, ma l'autore guadagna visibilità e badge points tramite updateBadges chiamato dopo

        // 2. Crea nuovo post
        const newPost = {
            ...originalPost,
            id: Date.now(),
            author: userName, // Chi ispira diventa l'autore del post nel suo feed
            authorId: userId,
            authorBadge: 1, // Default, poi ricalcolato
            timestamp: Date.now(),
            
            // Reset contatori per il nuovo post
            vybes: [],
            vybeCount: 0,
            contribs: [],
            ispiras: [],
            
            // Metadati Ispirazione
            isIspirato: true,
            originalPostId: originalPost.id,
            originalAuthor: originalPost.author,
            originalAuthorBadge: originalPost.authorBadge
        };

        posts.unshift(newPost); // Aggiungi in cima
        this.savePosts(posts);

        // 3. Aggiorna metriche chi ispira (guadagna punti)
        this.updateUserMetrics(userId, 'ispiras', 1);
    }

    /**
     * Aggiorna le metriche di un utente e ricalcola il badge.
     * @param {String} userId - ID dell'utente.
     * @param {String} key - Chiave metrica ('vybes', 'contribs', 'ispiras').
     * @param {Number} delta - Valore da aggiungere.
     */
    updateUserMetrics(userId, key, delta) {
        let metrics = JSON.parse(localStorage.getItem(this.metricsKey)) || {};
        
        if (!metrics[userId]) {
            metrics[userId] = { vybes: 0, contribs: 0, ispiras: 0 };
        }
        
        metrics[userId][key] = (metrics[userId][key] || 0) + delta;
        localStorage.setItem(this.metricsKey, JSON.stringify(metrics));

        this.updateBadges(userId, metrics[userId]);
    }

    /**
     * Ricalcola il badge utente in base allo score e aggiorna tutti i suoi post.
     * Score = vybes*1 + contribs*2 + ispiras*3
     * @param {String} userId - ID utente.
     * @param {Object} userMetrics - Metriche utente.
     */
    updateBadges(userId, userMetrics) {
        const score = (userMetrics.vybes * 1) + (userMetrics.contribs * 2) + (userMetrics.ispiras * 3);
        let newBadge = 1;

        if (score >= 50) newBadge = 4;      // Riferimento
        else if (score >= 25) newBadge = 3; // Esperto
        else if (score >= 10) newBadge = 2; // Qualificato
        
        // Aggiorna tutti i post di questo autore
        const posts = this.getPosts();
        let updated = false;
        posts.forEach(post => {
            if (post.authorId === userId && post.authorBadge !== newBadge) {
                post.authorBadge = newBadge;
                updated = true;
            }
        });

        if (updated) {
            this.savePosts(posts);
        }
    }

    /**
     * Restituisce oggetto badge (icona + label) dato il livello.
     * @param {Number} level - Livello badge (1-4).
     */
    getBadgeInfo(level) {
        const badges = {
            1: { icon: '🟡', label: 'Professionista Verificato' },
            2: { icon: '🟢', label: 'Contributore Qualificato' },
            3: { icon: '🔵', label: 'Esperto Riconosciuto' },
            4: { icon: '🟣', label: 'Riferimento di Settore' }
        };
        return badges[level] || badges[1];
    }

    /**
     * Restituisce l'etichetta della categoria contributo.
     * @param {String} cat - Codice categoria.
     */
    getContribCategoryLabel(cat) {
        const map = {
            'integrazione': '🔍 Integrazione tecnica',
            'visione': '⚖️ Visione alternativa',
            'domanda': '❓ Domanda professionale',
            'fonte': '📎 Fonte o riferimento'
        };
        return map[cat] || cat;
    }

    /**
     * Mostra/Nasconde i contributi di un post.
     * @param {Number} postId - ID del post.
     */
    toggleContribs(postId) {
        const container = document.getElementById(`contrib-container-${postId}`);
        if (!container) return;
        
        if (container.classList.contains('hidden')) {
            container.classList.remove('hidden');
            this.renderContribs(postId);
        } else {
            container.classList.add('hidden');
        }
    }

    /**
     * Renderizza la lista dei contributi.
     * @param {Number} postId - ID del post.
     */
    renderContribs(postId) {
        const container = document.getElementById(`contrib-container-${postId}`);
        if (!container) return;
        
        const posts = this.getPosts();
        const post = posts.find(p => p.id === postId);
        if (!post || !post.contribs || post.contribs.length === 0) {
            container.innerHTML = '<p class="text-sm text-gray-500 italic p-2">Nessun contributo ancora.</p>';
            return;
        }

        // Sort by timestamp desc
        const contribs = [...post.contribs].sort((a, b) => b.timestamp - a.timestamp);
        
        // Gestione "Mostra 3 contributi"
        const showAll = container.dataset.showAll === 'true';
        const visibleContribs = showAll ? contribs : contribs.slice(0, 3);
        const hasMore = contribs.length > 3;
        
        const html = visibleContribs.map(c => `
            <div class="mb-3 last:mb-0 p-3 bg-gray-50 rounded-lg text-sm border-l-4 border-blue-400">
                <div class="flex justify-between items-start mb-1">
                    <span class="font-bold text-gray-700 flex items-center gap-2">
                        <div class="w-6 h-6 rounded-full bg-gray-200 flex items-center justify-center text-xs text-gray-600">
                            ${c.user.charAt(0).toUpperCase()}
                        </div>
                        ${c.user}
                    </span>
                    <span class="text-xs text-gray-400">${new Date(c.timestamp).toLocaleDateString('it-IT')}</span>
                </div>
                <div class="text-xs font-semibold text-blue-700 mb-1 bg-blue-50 inline-block px-2 py-0.5 rounded">
                    ${this.getContribCategoryLabel(c.cat)}
                </div>
                <div class="text-gray-800 mt-1 leading-relaxed">${c.text}</div>
            </div>
        `).join('');
        
        let footer = '';
        if (hasMore && !showAll) {
            footer = `
                <button class="w-full text-center text-xs text-blue-600 hover:text-blue-800 font-medium py-2 mt-2 border-t border-gray-200 show-all-contribs-btn" aria-label="Mostra tutti i contributi">
                    Mostra altri ${contribs.length - 3} contributi
                </button>
            `;
        } else if (showAll && contribs.length > 3) {
             footer = `
                <button class="w-full text-center text-xs text-blue-600 hover:text-blue-800 font-medium py-2 mt-2 border-t border-gray-200 show-less-contribs-btn" aria-label="Mostra meno contributi">
                    Mostra meno
                </button>
            `;
        }
        
        container.innerHTML = `<div class="mt-4 space-y-3">${html}</div>${footer}`;
        
        // Listeners interni per paginazione
        const showAllBtn = container.querySelector('.show-all-contribs-btn');
        if (showAllBtn) {
            showAllBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                container.dataset.showAll = 'true';
                this.renderContribs(postId);
            });
        }
        
        const showLessBtn = container.querySelector('.show-less-contribs-btn');
        if (showLessBtn) {
            showLessBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                container.dataset.showAll = 'false';
                this.renderContribs(postId);
            });
        }
    }

    /**
     * Genera l'HTML per un singolo post.
     * @param {Object} post - Oggetto post.
     * @returns {String} HTML string.
     */
    postHTML(post) {
        const date = new Date(post.timestamp).toLocaleDateString('it-IT', {
            day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
        });
        
        const badge = this.getBadgeInfo(post.authorBadge);
        
        // Usa i contatori effettivi (post-sync)
        const vybeCount = post.effectiveVybeCount !== undefined ? post.effectiveVybeCount : (post.vybeCount || 0);
        const contribCount = post.effectiveContribCount !== undefined ? post.effectiveContribCount : (post.contribs ? post.contribs.length : 0);
        const ispiraCount = post.effectiveIspiraCount !== undefined ? post.effectiveIspiraCount : (post.ispiras ? post.ispiras.length : 0);
        
        const contribClass = contribCount > 0 ? "cursor-pointer hover:text-blue-600 toggle-contribs-btn" : "";
        
        // Logica "Ispirato da"
        let authorMeta = '';
        if (post.isIspirato) {
            const originalBadge = this.getBadgeInfo(post.originalAuthorBadge || 1);
            authorMeta = `
                <div class="ispira-badge">
                    <span>✨ Ispirato da</span>
                    <span class="font-semibold text-gray-700">${post.originalAuthor}</span>
                    <span title="${originalBadge.label}">${originalBadge.icon}</span>
                </div>
            `;
        }

        // Logica bottone Ispira
        const currentUser = 'current_user'; // Mock come in handleVybe
        const userId = 'current_user_id';   // Mock
        const isMyPost = post.authorId === userId;
        const hasInspired = post.ispiras && post.ispiras.some(i => i.user === currentUser);
        
        let ispiraBtn = '';
        if (isMyPost) {
             ispiraBtn = `
                <button class="text-xs px-2 py-1 rounded bg-gray-50 text-gray-400 cursor-not-allowed font-medium" disabled title="È il tuo post">
                    💡 Ispira
                </button>
            `;
        } else if (hasInspired) {
            ispiraBtn = `
                <button class="text-xs px-2 py-1 rounded bg-purple-50 text-purple-600 font-medium cursor-default" disabled>
                    ✨ Hai ispirato
                </button>
            `;
        } else {
            ispiraBtn = `
                <button class="ispira-btn text-xs px-2 py-1 rounded bg-blue-50 text-blue-600 hover:bg-blue-100 transition-colors font-medium" data-id="${post.id}">
                    💡 Ispira
                </button>
            `;
        }

        return `
            <article 
                class="post-card bg-white p-4 rounded-lg shadow-sm hover:shadow-md transition-shadow duration-200 mb-4 border border-gray-100"
                role="article" 
                aria-label="Post di ${post.author}"
                data-id="${post.id}"
            >
                <header class="flex justify-between items-start mb-2">
                    <div class="flex items-center gap-3">
                        <div class="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center text-gray-500 font-bold">
                            ${post.author.charAt(0)}
                        </div>
                        <div>
                            <h3 class="font-bold text-gray-800 text-sm flex items-center gap-2">
                                ${post.author} 
                                <span class="text-base" title="${badge.label}" aria-label="${badge.label}">${badge.icon}</span>
                            </h3>
                            ${authorMeta}
                            <span class="text-xs text-gray-500">${date} • ${post.topic || 'Generale'}</span>
                        </div>
                    </div>
                    <button class="text-gray-400 hover:text-gray-600" aria-label="Opzioni post">
                        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z"></path>
                        </svg>
                    </button>
                </header>
                
                <div class="mb-3 text-gray-700 text-sm leading-relaxed">
                    ${post.content}
                </div>
                
                <!-- Counter Vybe/Contrib/Ispira -->
                <div class="flex gap-3 mb-3 text-xs text-gray-500 border-b border-gray-50 pb-2">
                    <span class="flex items-center gap-1" title="Vybe totali">
                        ⚡ <strong>${vybeCount}</strong> Vybe
                    </span>
                    <span class="flex items-center gap-1 ${contribClass}" title="Vedi contributi" data-id="${post.id}">
                        💬 <strong>${contribCount}</strong> Contrib
                    </span>
                    <span class="flex items-center gap-1" title="Ispirazioni">
                        💡 <strong>${ispiraCount}</strong> Ispira
                    </span>
                </div>

                <footer class="flex items-center justify-between pt-1">
                    <div class="flex gap-4 relative vybe-container">
                        <button 
                            class="vybe-btn flex items-center gap-1 text-gray-500 hover:text-blue-600 text-sm font-medium transition-colors px-2 py-1 rounded hover:bg-gray-50" 
                            aria-label="Dai un Vybe"
                            aria-haspopup="true"
                            aria-expanded="false"
                            data-id="${post.id}"
                            id="vybe-btn-${post.id}"
                        >
                            <span>⚡</span> Vybe
                        </button>

                        <!-- Dropdown Vybe -->
                        <div id="vybe-dropdown-${post.id}" class="vybe-dropdown" role="menu" aria-labelledby="vybe-btn-${post.id}">
                            <button class="vybe-option vybe-option-btn" role="menuitem" data-id="${post.id}" data-type="utile">
                                <span>👍</span> Utile
                            </button>
                            <button class="vybe-option vybe-option-btn" role="menuitem" data-id="${post.id}" data-type="confermo">
                                <span>✔️</span> Confermo <span class="text-xs text-gray-400 ml-auto">(Verif.)</span>
                            </button>
                            <button class="vybe-option vybe-option-btn" role="menuitem" data-id="${post.id}" data-type="conforme">
                                <span>📚</span> Conforme <span class="text-xs text-gray-400 ml-auto">(Verif.)</span>
                            </button>
                            <button class="vybe-option vybe-option-btn" role="menuitem" data-id="${post.id}" data-type="testato">
                                <span>🧪</span> Testato <span class="text-xs text-gray-400 ml-auto">(Verif.)</span>
                            </button>
                        </div>

                        <button 
                            class="contrib-btn flex items-center gap-1 text-gray-500 hover:text-green-600 text-sm font-medium transition-colors px-2 py-1 rounded hover:bg-gray-50" 
                            aria-label="Contribuisci" 
                            data-id="${post.id}"
                        >
                            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"></path></svg>
                            Contribuisci
                        </button>
                    </div>
                    
                    <div>
                        ${ispiraBtn}
                    </div>
                </footer>
                
                <!-- Container Contributi -->
                <div id="contrib-container-${post.id}" class="hidden mt-3 border-t border-gray-100 pt-3 bg-gray-50/50 rounded-b-lg -mx-4 -mb-4 px-4 pb-4">
                </div>
            </article>
        `;
    }
}

// Export globale
window.feedMgr = new FeedManager();
