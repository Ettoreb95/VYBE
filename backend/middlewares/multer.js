import multer from "multer";
import path from "path";

// Configura lo storage su disco
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        // Usa una cartella temporanea sicura, idealmente 'public/temp' o '/tmp'
        cb(null, "public/temp"); 
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        const ext = path.extname(file.originalname).toLowerCase();
        
        // Usa req.userId se disponibile per tracciare meglio i file
        const prefix = req.userId ? `user-${req.userId}-` : 'guest-';
        
        cb(null, prefix + uniqueSuffix + ext);
    }
});

// Filtra i file per MIME type
const fileFilter = (req, file, cb) => {
    const allowedTypes = [
        "image/jpeg",
        "image/png",
        "image/webp",
        "video/mp4"
    ];
    
    if (allowedTypes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        // Rifiuta il file
        cb(new Error("File type not supported. Only images (jpeg, png, webp) and videos (mp4) are allowed."), false);
    }
};

// Middleware di upload
export const upload = multer({
    storage: storage,
    fileFilter: fileFilter,
    limits: {
        fileSize: 10 * 1024 * 1024 // 10MB
    }
});
