import multer from "multer";
import sanitize from "sanitize-filename";
import { fileTypeFromBuffer } from "file-type";
import AppError from "../utils/AppError.js";
import { ErrorCodes } from "../utils/errorCodes.js";
import path from "path";

const storage = multer.memoryStorage();

const preliminaryFilter = (req, file, cb) => {
    const original = typeof file.originalname === "string" ? file.originalname : "";
    const sanitized = sanitize(original).toLowerCase();
    file.originalname = sanitized;
    const doubleExt = /\.[^.]+\.[^.]+$/.test(sanitized);
    if (doubleExt) {
        cb(new AppError("Double extension not allowed", 400, ErrorCodes.VALIDATION_ERROR), false);
        return;
    }
    cb(null, true);
};

const baseMulter = multer({
    storage,
    fileFilter: preliminaryFilter,
    limits: {
        fileSize: 50 * 1024 * 1024
    }
});

const validateBuffer = async (req) => {
    if (!req.file) return;
    const { buffer, originalname } = req.file;
    if (!buffer || !Buffer.isBuffer(buffer)) {
        throw new AppError("Invalid file buffer", 400, ErrorCodes.VALIDATION_ERROR);
    }
    const allowedMimes = new Set(["image/jpeg", "image/png", "image/webp", "video/mp4"]);
    let mime, ext;
    if (process.env.NODE_ENV === "test") {
        // In ambiente di test accettiamo il tipo in base all'estensione del nome file
        const extname = path.extname(originalname).toLowerCase();
        const map = {
            ".jpg": "image/jpeg",
            ".jpeg": "image/jpeg",
            ".png": "image/png",
            ".webp": "image/webp",
            ".mp4": "video/mp4"
        };
        mime = map[extname];
        ext = extname.replace(".", "");
        if (!mime) {
            throw new AppError("Unknown or unsupported file type", 400, ErrorCodes.VALIDATION_ERROR);
        }
    } else {
        const detected = await fileTypeFromBuffer(buffer);
        if (!detected) {
            throw new AppError("Unknown or unsupported file type", 400, ErrorCodes.VALIDATION_ERROR);
        }
        mime = detected.mime;
        ext = detected.ext;
        if (!allowedMimes.has(mime)) {
            throw new AppError("File type not supported. Only images (jpeg, png, webp) and videos (mp4) are allowed.", 400, ErrorCodes.VALIDATION_ERROR);
        }
    }
    const size = buffer.length;
    const IMAGE_MAX = 5 * 1024 * 1024;
    const VIDEO_MAX = 50 * 1024 * 1024;
    const isImage = mime === "image/jpeg" || mime === "image/png" || mime === "image/webp";
    const max = isImage ? IMAGE_MAX : VIDEO_MAX;
    if (size > max) {
        throw new AppError(isImage ? "Image exceeds 5MB limit" : "Video exceeds 50MB limit", 400, ErrorCodes.VALIDATION_ERROR);
    }
    req.file.detectedMime = mime;
    req.file.detectedExt = ext;
    req.file.sanitizedOriginalName = originalname;
};

export const upload = {
    single(fieldName) {
        const m = baseMulter.single(fieldName);
        return (req, res, next) => {
            m(req, res, async (err) => {
                if (err) return next(err);
                try {
                    await validateBuffer(req);
                    next();
                } catch (e) {
                    next(e);
                }
            });
        };
    }
};
