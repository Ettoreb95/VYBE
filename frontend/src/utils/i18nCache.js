/**
 * Simple LRU (Least Recently Used) Cache for i18n translations.
 * Stores up to MAX_SIZE entries.
 * Used to cache the resolved template strings for keys to avoid object traversal.
 */
class I18nCache {
  constructor(maxSize = 200) {
    this.maxSize = maxSize;
    this.cache = new Map(); // Map preserves insertion order
    this.stats = {
      hits: 0,
      misses: 0,
      size: 0
    };
  }

  /**
   * Get a value from the cache.
   * Moves the accessed item to the end (most recently used).
   * @param {string} lang - Language code
   * @param {string} key - Translation key
   * @returns {string|null} - Cached value or null
   */
  get(lang, key) {
    const cacheKey = `${lang}:${key}`;
    if (this.cache.has(cacheKey)) {
      // Cache hit
      this.stats.hits++;
      const value = this.cache.get(cacheKey);
      // Refresh: delete and re-set to move to end
      this.cache.delete(cacheKey);
      this.cache.set(cacheKey, value);
      return value;
    }
    // Cache miss
    this.stats.misses++;
    return null;
  }

  /**
   * Set a value in the cache.
   * Evicts the oldest item if cache is full.
   * @param {string} lang - Language code
   * @param {string} key - Translation key
   * @param {string} value - Translation value
   */
  set(lang, key, value) {
    const cacheKey = `${lang}:${key}`;
    
    // If exists, delete to update position
    if (this.cache.has(cacheKey)) {
      this.cache.delete(cacheKey);
    } else if (this.cache.size >= this.maxSize) {
      // Evict oldest (first item in Map)
      const firstKey = this.cache.keys().next().value;
      this.cache.delete(firstKey);
    }

    this.cache.set(cacheKey, value);
    this.stats.size = this.cache.size;
  }

  /**
   * Clear cache for a specific language or all if not provided.
   * @param {string} [lang] - Optional language code to clear
   */
  clear(lang) {
    if (lang) {
      // Delete only keys starting with lang:
      for (const key of this.cache.keys()) {
        if (key.startsWith(`${lang}:`)) {
          this.cache.delete(key);
        }
      }
    } else {
      this.cache.clear();
    }
    this.stats.size = this.cache.size;
  }

  /**
   * Get cache statistics.
   * @returns {Object} - { hits, misses, size }
   */
  getStats() {
    return { ...this.stats };
  }
}

// Singleton instance
export const i18nCache = new I18nCache();
export default i18nCache;
