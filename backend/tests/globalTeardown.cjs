module.exports = async () => {
  const mod = await import('./globalTeardown.js');
  const fn = mod && (mod.default || mod.globalTeardown || mod.teardown || mod);
  if (typeof fn === 'function') {
    return fn();
  }
};
