/**
 * @typedef {'card'|'list'} FeedLayout
 */

const STORAGE_KEY = 'vybe:feedLayout';

/**
 * @param {unknown} value
 * @returns {FeedLayout}
 */
export const normalizeFeedLayout = (value) => {
  const v = String(value || '')
    .trim()
    .toLowerCase();
  if (v === 'list') return 'list';
  return 'card';
};

/**
 * @param {FeedLayout} layout
 * @returns {boolean}
 */
export const setStoredFeedLayout = (layout) => {
  try {
    globalThis?.localStorage?.setItem(STORAGE_KEY, layout);
    return true;
  } catch (_err) {
    return false;
  }
};

/**
 * @returns {FeedLayout|null}
 */
export const getStoredFeedLayout = () => {
  try {
    const v = globalThis?.localStorage?.getItem(STORAGE_KEY);
    if (!v) return null;
    return normalizeFeedLayout(v);
  } catch (_err) {
    return null;
  }
};

/**
 * Applies feed layout globally via a data attribute and persists the preference in localStorage.
 *
 * @param {FeedLayout} layout
 * @returns {{ ok: boolean, layout: FeedLayout }}
 */
export const applyFeedLayout = (layout) => {
  const root = globalThis?.document?.documentElement;
  const normalized = normalizeFeedLayout(layout);

  setStoredFeedLayout(normalized);

  if (!root) return { ok: false, layout: normalized };

  try {
    root.setAttribute('data-feed-layout', normalized);
    return { ok: true, layout: normalized };
  } catch (_err) {
    return { ok: false, layout: normalized };
  }
};
