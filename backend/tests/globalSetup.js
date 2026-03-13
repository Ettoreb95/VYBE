export default async function globalSetup() {
  process.env.NODE_ENV = 'test';
  process.env.DISABLE_LANGUAGE_DETECTION = 'true';
  try {
    const mod = await import('./sprintSetup.js');
    const fn = mod && (mod.default || mod.setup || mod);
    if (typeof fn === 'function') {
      await fn();
    }
  } catch {
    // optional
  }
}
