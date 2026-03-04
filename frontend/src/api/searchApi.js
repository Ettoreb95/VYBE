import client from './client';

/**
 * Esegue una ricerca globale nel sistema
 * @param {string} query - Termine di ricerca (min 2 caratteri)
 * @param {string} type - Tipo di ricerca: 'all' | 'users' | 'threads' | 'topics'
 * @param {number} page - Pagina corrente (default 1)
 * @param {number} limit - Risultati per pagina (default 10)
 * @returns {Promise<Object>} - Risultati della ricerca
 */
export const searchAll = async (query, type = 'all', page = 1, limit = 10) => {
    try {
        if (!query || query.trim().length < 2) {
            throw new Error('Query troppo corta');
        }

        const response = await client.get('/search', {
            params: {
                q: query,
                type,
                page,
                limit
            }
        });

        return response.data;
    } catch (error) {
        console.error('Search API Error:', error);
        throw error;
    }
};

/**
 * Cerca solo utenti
 * @param {string} query - Termine di ricerca
 * @param {number} page - Pagina corrente
 * @param {number} limit - Risultati per pagina
 * @returns {Promise<Object>} - Risultati utenti
 */
export const searchUsers = async (query, page = 1, limit = 10) => {
    try {
        return await searchAll(query, 'users', page, limit);
    } catch (error) {
        console.error('Search Users API Error:', error);
        throw error;
    }
};

/**
 * Cerca solo thread/post
 * @param {string} query - Termine di ricerca
 * @param {number} page - Pagina corrente
 * @param {number} limit - Risultati per pagina
 * @returns {Promise<Object>} - Risultati thread
 */
export const searchThreads = async (query, page = 1, limit = 10) => {
    try {
        return await searchAll(query, 'threads', page, limit);
    } catch (error) {
        console.error('Search Threads API Error:', error);
        throw error;
    }
};

/**
 * Cerca solo topic
 * @param {string} query - Termine di ricerca
 * @param {number} page - Pagina corrente
 * @param {number} limit - Risultati per pagina
 * @returns {Promise<Object>} - Risultati topic
 */
export const searchTopics = async (query, page = 1, limit = 10) => {
    try {
        return await searchAll(query, 'topics', page, limit);
    } catch (error) {
        console.error('Search Topics API Error:', error);
        throw error;
    }
};
