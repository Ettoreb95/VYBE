// Test-friendly socket aggregator
export { app } from './app.js';
// Placeholders to satisfy named imports in tests without booting sockets
export const io = undefined;
export const server = undefined;
export { getSocketIds } from './socketHandlers/presenceHandler.js';
