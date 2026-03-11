import Post from "../models/post.model.js";
import UserThreadStatus from "../models/userThreadStatus.model.js";
import User from "../models/user.model.js";
import AppError from "../utils/AppError.js";
import { ErrorCodes } from "../utils/errorCodes.js";

// Get threads user is subscribed to (commented or author)
export const getSubscribedThreads = async (req, res, next) => {
    try {
        const userId = req.userId;
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const skip = (page - 1) * limit;

        // Find subscribed thread statuses (excluding hidden)
        const statuses = await UserThreadStatus.find({ 
            user: userId, 
            isSubscribed: true,
            isHidden: false
        })
        .select('post lastReadAt')
        .lean();

        const postIds = statuses.map(s => s.post);
        const lastReadMap = statuses.reduce((acc, s) => {
            acc[s.post.toString()] = s.lastReadAt;
            return acc;
        }, {});

        // Fetch posts
        const threads = await Post.find({ _id: { $in: postIds } })
            .sort({ updatedAt: -1 }) // Sort by last activity
            .skip(skip)
            .limit(limit)
            .populate('author', 'username profileImage')
            .populate({
                path: 'comments',
                options: { sort: { createdAt: -1 }, limit: 1 },
                populate: { path: 'author', select: 'username' }
            })
            .lean();

        // Add unread status
        const processedThreads = threads.map(thread => {
            const lastRead = lastReadMap[thread._id.toString()] || new Date(0);
            const isUnread = new Date(thread.updatedAt) > new Date(lastRead);
            
            return {
                ...thread,
                isUnread,
                lastActivityAt: thread.updatedAt,
                lastComment: thread.comments[0] || null,
                comments: undefined // Remove full array
            };
        });

        res.status(200).json({
            success: true,
            threads: processedThreads,
            hasMore: processedThreads.length === limit
        });

    } catch (error) {
        next(error);
    }
};

// Get threads from friends (following)
export const getFriendThreads = async (req, res, next) => {
    try {
        const userId = req.userId;
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const skip = (page - 1) * limit;

        const user = await User.findById(userId);
        if (!user) return next(new AppError("User not found", 404, ErrorCodes.NOT_FOUND));

        const following = user.following;

        // Fetch posts from following
        const threads = await Post.find({ author: { $in: following } })
            .sort({ updatedAt: -1 })
            .skip(skip)
            .limit(limit)
            .populate('author', 'username profileImage')
            .populate({
                path: 'comments',
                options: { sort: { createdAt: -1 }, limit: 1 },
                populate: { path: 'author', select: 'username' }
            })
            .lean();

        // Check read status for these threads (optional, but good for UX)
        // We only check if there is a status entry
        const threadIds = threads.map(t => t._id);
        const statuses = await UserThreadStatus.find({
            user: userId,
            post: { $in: threadIds }
        }).lean();
        
        const lastReadMap = statuses.reduce((acc, s) => {
            acc[s.post.toString()] = s.lastReadAt;
            return acc;
        }, {});

        const processedThreads = threads.map(thread => {
            const lastRead = lastReadMap[thread._id.toString()] || new Date(0);
            const isUnread = new Date(thread.updatedAt) > new Date(lastRead);
            
            return {
                ...thread,
                isUnread,
                lastActivityAt: thread.updatedAt,
                lastComment: thread.comments[0] || null
            };
        });

        res.status(200).json({
            success: true,
            threads: processedThreads,
            hasMore: processedThreads.length === limit
        });

    } catch (error) {
        next(error);
    }
};

export const markThreadAsRead = async (req, res, next) => {
    try {
        const { threadId } = req.params;
        const userId = req.userId;

        await UserThreadStatus.findOneAndUpdate(
            { user: userId, post: threadId },
            { lastReadAt: new Date() },
            { upsert: true, new: true }
        );

        res.status(200).json({ success: true });
    } catch (error) {
        next(error);
    }
};

export const hideThread = async (req, res, next) => {
    try {
        const { threadId } = req.params;
        const userId = req.userId;

        await UserThreadStatus.findOneAndUpdate(
            { user: userId, post: threadId },
            { isHidden: true },
            { upsert: true, new: true }
        );

        res.status(200).json({ success: true });
    } catch (error) {
        next(error);
    }
};

export const unhideThread = async (req, res, next) => {
    try {
        const { threadId } = req.params;
        const userId = req.userId;

        await UserThreadStatus.findOneAndUpdate(
            { user: userId, post: threadId },
            { isHidden: false },
            { new: true }
        );

        res.status(200).json({ success: true });
    } catch (error) {
        next(error);
    }
};

// New: Subscribed threads by Engagement Score
export const getSubscribedThreadsByEngagement = async (req, res, next) => {
    try {
        const userId = req.userId;
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 50; // Max 50 per user request
        const skip = (page - 1) * limit;

        // Get subscribed post IDs
        const statuses = await UserThreadStatus.find({ 
            user: userId, 
            isSubscribed: true,
            isHidden: false
        })
        .select('post lastReadAt')
        .lean();

        const postIds = statuses.map(s => s.post);
        const lastReadMap = statuses.reduce((acc, s) => {
            acc[s.post.toString()] = s.lastReadAt;
            return acc;
        }, {});

        // Fetch posts sorted by engagementScore
        const threads = await Post.find({ _id: { $in: postIds } })
            .sort({ engagementScore: -1 })
            .skip(skip)
            .limit(limit)
            .populate('author', 'username profileImage')
            .populate({
                path: 'comments',
                options: { sort: { createdAt: -1 }, limit: 1 },
                populate: { path: 'author', select: 'username' }
            })
            .lean();

        const processedThreads = threads.map(thread => {
            const lastRead = lastReadMap[thread._id.toString()] || new Date(0);
            const isUnread = new Date(thread.updatedAt) > new Date(lastRead);
            
            return {
                ...thread,
                isUnread,
                lastActivityAt: thread.updatedAt,
                lastComment: thread.comments[0] || null
            };
        });

        res.status(200).json({
            success: true,
            threads: processedThreads,
            hasMore: processedThreads.length === limit
        });

    } catch (error) {
        next(error);
    }
};

// New: Friends Content with filters
export const getFriendsContent = async (req, res, next) => {
    try {
        const userId = req.userId;
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 100; // Max 100
        const skip = (page - 1) * limit;
        const { timeRange } = req.query; // e.g., '7d', '30d'

        const user = await User.findById(userId);
        if (!user) return next(new AppError("User not found", 404, ErrorCodes.NOT_FOUND));

        const following = user.following;

        const query = { author: { $in: following } };

        if (timeRange) {
            const now = new Date();
            const startDate = new Date();
            if (timeRange === '7d') startDate.setDate(now.getDate() - 7);
            else if (timeRange === '30d') startDate.setDate(now.getDate() - 30);
            
            if (timeRange !== 'all') {
                query.createdAt = { $gte: startDate };
            }
        }

        const threads = await Post.find(query)
            .sort({ createdAt: -1 }) // Timestamp descending
            .skip(skip)
            .limit(limit)
            .populate('author', 'username profileImage')
            .populate({
                path: 'comments',
                options: { sort: { createdAt: -1 }, limit: 1 },
                populate: { path: 'author', select: 'username' }
            })
            .lean();

        // Check read status
        const threadIds = threads.map(t => t._id);
        const statuses = await UserThreadStatus.find({
            user: userId,
            post: { $in: threadIds }
        }).lean();
        
        const lastReadMap = statuses.reduce((acc, s) => {
            acc[s.post.toString()] = s.lastReadAt;
            return acc;
        }, {});

        const processedThreads = threads.map(thread => {
            const lastRead = lastReadMap[thread._id.toString()] || new Date(0);
            const isUnread = new Date(thread.updatedAt) > new Date(lastRead);
            
            return {
                ...thread,
                isUnread,
                lastActivityAt: thread.updatedAt,
                lastComment: thread.comments[0] || null
            };
        });

        res.status(200).json({
            success: true,
            threads: processedThreads,
            hasMore: processedThreads.length === limit
        });

    } catch (error) {
        next(error);
    }
};

// Search threads
export const searchThreads = async (req, res, next) => {
    try {
        const { q } = req.query;
        
        if (!q) {
            return res.status(200).json({ threads: [], total: 0 });
        }

        const limit = parseInt(req.query.limit) || 20;
        const regex = new RegExp(q, 'i');

        // Query: title OR content matches regex
        const query = {
            $or: [
                { title: { $regex: regex } },
                { content: { $regex: regex } }
            ]
        };

        const threads = await Post.find(query)
            .sort({ createdAt: -1 })
            .limit(limit)
            .populate('author', 'username profileImage')
            .select('title content author likes createdAt')
            .lean();

        const total = await Post.countDocuments(query);

        const processedThreads = threads.map(thread => {
            // Extract hashtags from content (simple regex)
            const hashtags = (thread.content.match(/#[a-z0-9_]+/gi) || []);
            
            return {
                _id: thread._id,
                title: thread.title,
                content: thread.content,
                author: thread.author,
                hashtags: hashtags,
                likesCount: thread.likes ? thread.likes.length : 0,
                createdAt: thread.createdAt
            };
        });

        res.status(200).json({
            threads: processedThreads,
            total
        });

    } catch (error) {
        next(error);
    }
};
