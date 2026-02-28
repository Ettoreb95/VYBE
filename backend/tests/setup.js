import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { app } from '../socket.js';
import authRoutes from '../routes/auth.routes.js';

let mongoServer;

// Configurazione App per Test
// Poiché non possiamo modificare index.js e socket.js non ha le route,
// dobbiamo montare le route qui per l'ambiente di test.
app.use('/api/auth', authRoutes);

// Global Error Handler per Test (simile a index.js)
app.use((err, req, res, next) => {
    const statusCode = err.statusCode || 500;
    res.status(statusCode).json({
        success: false,
        message: err.message,
        code: err.code || 'INTERNAL_ERROR'
    });
});

beforeAll(async () => {
    // Avvia MongoDB in-memory
    mongoServer = await MongoMemoryServer.create();
    const uri = mongoServer.getUri();

    // Connetti mongoose all'istanza in-memory
    await mongoose.connect(uri);
});

afterAll(async () => {
    // Chiudi connessione e stoppa server
    await mongoose.disconnect();
    await mongoServer.stop();
});

afterEach(async () => {
    // Pulisci il DB tra un test e l'altro
    const collections = mongoose.connection.collections;
    for (const key in collections) {
        await collections[key].deleteMany({});
    }
});

// Mock delle variabili d'ambiente necessarie
process.env.JWT_SECRET = 'test-secret';
process.env.NODE_ENV = 'test';

export { app };
