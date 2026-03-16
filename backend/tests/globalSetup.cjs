module.exports = async () => {
  const mod = await import('./globalSetup.js');
  const fn = mod && (mod.default || mod.globalSetup || mod.setup || mod);
  if (typeof fn === 'function') {
    return fn();
  }
};
