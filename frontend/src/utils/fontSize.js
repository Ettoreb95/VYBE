export const applyFontSize = (size) => {
  const root = document?.documentElement;
  if (!root) return;

  const s = String(size || '')
    .trim()
    .toLowerCase();
  const scale = s === 'small' ? 0.875 : s === 'large' ? 1.125 : 1;
  root.style.setProperty('--font-scale', String(scale));
};
