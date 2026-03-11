import { v2 as cloudinary } from 'cloudinary';
import fs from 'fs';
import dotenv from 'dotenv';
import logger from '../utils/logger.js';

dotenv.config();

// Configurazione una tantum all'avvio
cloudinary.config({ 
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME, 
    api_key: process.env.CLOUDINARY_API_KEY, 
    api_secret: process.env.CLOUDINARY_API_SECRET 
});

/**
 * Carica un file su Cloudinary e rimuove il file locale.
 * @param {string} localFilePath - Il percorso del file locale da caricare.
 * @returns {Promise<Object|null>} Risultato di Cloudinary o null in caso di errore.
 */
const uploadOnCloudinary = async (localFilePath) => {
    try {
        if (!localFilePath) return null;

        // Carica su Cloudinary
        const response = await cloudinary.uploader.upload(localFilePath, {
            resource_type: "auto" // Rileva automaticamente se immagine o video
        });

        // Rimuovi il file locale in modo sicuro
        try {
            await fs.promises.unlink(localFilePath);
            logger.info("File removed successfully", localFilePath);
        } catch (_unlinkError) {
            logger.error("Error removing local file:", _unlinkError.message);
            // Non bloccare il flusso se la cancellazione fallisce, ma logga l'errore
        }

        return response;

    } catch (error) {
        logger.error("Cloudinary Upload Error:", error.message);
        
        // Tentativo di pulizia anche in caso di errore upload
        try {
            await fs.promises.unlink(localFilePath);
        } catch (_unlinkError) {
            // Ignora errori di cancellazione se il file non esiste o altro
        }
        
        return null;
    }
};

export { uploadOnCloudinary };
