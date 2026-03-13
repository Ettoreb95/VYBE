import { app } from './app.js';
import { server, io } from './socketServer.js';
import { registerConnectionHandlers } from './socketHandlers/connectionHandler.js';
export { getSocketIds } from './socketHandlers/presenceHandler.js';

registerConnectionHandlers(io);

export { app, io, server };
