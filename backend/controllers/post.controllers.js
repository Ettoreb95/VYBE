import Post from "../models/post.model.js";
import User from "../models/user.model.js";
import { uploadOnCloudinary } from "../config/cloudinary.js";
import { isValidContrib } from "../utils/moderation.js";
import AppError from "../utils/AppError.js";
import { ErrorCodes } from "../utils/errorCodes.js";

/**
 * Crea un nuovo post con immagine o video.
 * @param {Object} req - Richiesta Express con req.file
 * @param {Object} res - Risposta Express
 */
export const createPost = async (req, res) => {
    try {
        const { content, topic } = req.body;
        const userId = req.userId; // Dal middleware isAuth

        if (!content) {
            return res.status(400).json({ success: false, message: "Content is required" });
        }

        const validation = isValidContrib(content);
        if (!validation.valid) {
            return res.status(400).json({ success: false, message: validation.reason });
        }

        let mediaUrl = null;
        let mediaType = null;

        // Gestione upload file se presente
        if (req.file) {
            const uploadResult = await uploadOnCloudinary(req.file.path);
            
            if (!uploadResult) {
                // Gestione fallimento upload come richiesto
                return res.status(500).json({ 
                    success: false, 
                    message: "Failed to upload media. Please try again." 
                });
            }

            mediaUrl = uploadResult.secure_url;
            mediaType = uploadResult.resource_type; // 'image' o 'video'
        }

        const newPost = new Post({
            author: userId,
            content,
            topic: topic || 'general',
            mediaUrl,
            mediaType
        });

        await newPost.save();

        // Populate author info before returning
        await newPost.populate('author', 'username profileImage');

        res.status(201).json({
            success: true,
            post: newPost,
            message: "Post created successfully"
        });

    } catch (error) {
        console.error("Create Post Error:", error.message);
        res.status(500).json({ success: false, message: "Internal Server Error" });
    }
};

/**
 * Recupera tutti i post per il feed.
 * @param {Object} req - Richiesta Express
 * @param {Object} res - Risposta Express
 */
export const getPosts = async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const skip = (page - 1) * limit;

        const { username } = req.query;
        let filter = {};

        if (username) {
            const user = await User.findOne({ username });
            if (!user) {
                return res.status(404).json({ success: false, message: "User not found" });
            }
            filter = { author: user._id };
        }

        const totalPosts = await Post.countDocuments(filter);
        const totalPages = Math.ceil(totalPosts / limit);

        const posts = await Post.find(filter)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .populate("author", "username profileImage")
            .populate({
                path: "comments",
                options: { sort: { createdAt: -1 }, limit: 2 },
                populate: { path: "author", select: "username profileImage" }
            })
            .lean();

        const processedPosts = posts.map(post => ({
            ...post,
            likesCount: post.likes ? post.likes.length : 0,
            isLikedByMe: req.userId && post.likes ? post.likes.some(id => id.toString() === req.userId.toString()) : false,
            // Restituisco gli ultimi 3 like (ID) per mostrare "piaciuto da X..." senza appesantire troppo
            recentLikes: post.likes ? post.likes.slice(-3) : [],
            likes: undefined // Rimuovo array completo likes per ottimizzare payload
        }));

        res.status(200).json({
            success: true,
            posts: processedPosts,
            totalPosts,
            page,
            totalPages
        });

    } catch (error) {
        console.error("Get Posts Error:", error.message);
        res.status(500).json({ success: false, message: "Internal Server Error" });
    }
};

/**
 * Recupera i post degli utenti seguiti.
 * @param {Object} req - Richiesta Express
 * @param {Object} res - Risposta Express
 */
export const getFollowingPosts = async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const skip = (page - 1) * limit;

        const userId = req.userId;
        const user = await User.findById(userId);
        
        if (!user) {
            return res.status(404).json({ success: false, message: "User not found" });
        }

        const following = user.following;
        const filter = { author: { $in: following } };

        const totalPosts = await Post.countDocuments(filter);
        const totalPages = Math.ceil(totalPosts / limit);

        const posts = await Post.find(filter)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .populate("author", "username profileImage")
            .populate({
                path: "comments",
                options: { sort: { createdAt: -1 }, limit: 2 },
                populate: { path: "author", select: "username profileImage" }
            })
            .lean();

        const processedPosts = posts.map(post => ({
            ...post,
            likesCount: post.likes ? post.likes.length : 0,
            isLikedByMe: post.likes ? post.likes.some(id => id.toString() === userId.toString()) : false,
            // Restituisco gli ultimi 3 like (ID)
            recentLikes: post.likes ? post.likes.slice(-3) : [],
            likes: undefined
        }));

        res.status(200).json({
            success: true,
            posts: processedPosts,
            totalPosts,
            page,
            totalPages
        });

    } catch (error) {
        console.error("Get Following Posts Error:", error.message);
        res.status(500).json({ success: false, message: "Internal Server Error" });
    }
};

/**
 * Aggiorna la foto profilo dell'utente.
 * @param {Object} req - Richiesta Express con req.file
 * @param {Object} res - Risposta Express
 */
export const updateProfilePicture = async (req, res) => {
    try {
        const userId = req.userId;

        if (!req.file) {
            return res.status(400).json({ success: false, message: "No file uploaded" });
        }

        const uploadResult = await uploadOnCloudinary(req.file.path);

        if (!uploadResult) {
            return res.status(500).json({ 
                success: false, 
                message: "Failed to upload profile picture. Please try again." 
            });
        }

        // Aggiorna il modello User con il nuovo URL
        const user = await User.findByIdAndUpdate(userId, { profileImage: uploadResult.secure_url }, { new: true });

        res.status(200).json({
            success: true,
            profileImage: uploadResult.secure_url,
            message: "Profile picture updated successfully"
        });

    } catch (error) {
        console.error("Update Profile Pic Error:", error.message);
        res.status(500).json({ success: false, message: "Internal Server Error" });
    }
};

/**
 * Mette o toglie il like a un post.
 * @param {Object} req - Richiesta Express
 * @param {Object} res - Risposta Express
 */
export const likePost = async (req, res) => {
    try {
        const postId = req.params.id;
        const userId = req.userId;

        const post = await Post.findById(postId);
        if (!post) {
            return res.status(404).json({ success: false, message: "Post not found" });
        }

        const isLiked = post.likes.includes(userId);

        if (isLiked) {
            // Unlike
            post.likes = post.likes.filter(id => id.toString() !== userId.toString());
        } else {
            // Like
            post.likes.push(userId);
        }

        await post.save();
        
        // Popola i likes per restituire i dati aggiornati
        await post.populate("likes", "username profileImage");

        res.status(200).json({
            success: true,
            likes: post.likes,
            message: isLiked ? "Post unliked" : "Post liked"
        });

    } catch (error) {
        console.error("Like Post Error:", error.message);
        res.status(500).json({ success: false, message: "Internal Server Error" });
    }
};

/**
 * Recupera la lista completa dei like di un post.
 * @param {Object} req - Richiesta Express
 * @param {Object} res - Risposta Express
 */
export const getPostLikes = async (req, res, next) => {
    try {
        const postId = req.params.id;

        const post = await Post.findById(postId).populate("likes", "username profileImage name");
        
        if (!post) {
            return next(new AppError("Post not found", 404, ErrorCodes.NOT_FOUND));
        }

        res.status(200).json({
            success: true,
            likes: post.likes
        });

    } catch (error) {
        next(error);
    }
};
