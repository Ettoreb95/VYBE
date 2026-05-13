/**
 * Applies or removes the global "reduce motion" behavior by toggling a class on <html>.
 *
 * @param {boolean} enabled
 * @returns {boolean} true if executed on a real document, false otherwise
 */
export const applyReduceMotion = (enabled) => {
  const root = globalThis?.document?.documentElement;
  if (!root) return false;

  try {
    if (enabled) root.classList.add('reduce-motion');
    else root.classList.remove('reduce-motion');
    return true;
  } catch (_err) {
    return false;
  }
};
