import Comment from "../models/comment.model.js";
import Post from "../models/post.model.js";
import { isValidContrib } from "../utils/moderation.js";

export const createComment = async (req, res) => {
    try {
        const { content, postId, category } = req.body;
        const userId = req.userId;

        if (!content || !postId) {
            return res.status(400).json({ success: false, message: "Content and Post ID are required" });
        }

        const validation = isValidContrib(content);
        if (!validation.valid) {
            return res.status(400).json({ success: false, message: validation.reason });
        }

        const newComment = new Comment({
            content,
            author: userId,
            post: postId,
            category: category || 'integrazione'
        });

        await newComment.save();

        // Update Post with new comment
        await Post.findByIdAndUpdate(postId, {
            $push: { comments: newComment._id }
        });

        await newComment.populate('author', 'username profileImage');

        res.status(201).json({
            success: true,
            comment: newComment,
            message: "Comment added successfully"
        });

    } catch (error) {
        console.error("Create Comment Error:", error.message);
        res.status(500).json({ success: false, message: "Internal Server Error" });
    }
};

export const getComments = async (req, res) => {
    try {
        const { postId } = req.params;

        const comments = await Comment.find({ post: postId })
            .sort({ createdAt: -1 })
            .populate('author', 'username profileImage');

        res.status(200).json({
            success: true,
            comments
        });

    } catch (error) {
        console.error("Get Comments Error:", error.message);
        res.status(500).json({ success: false, message: "Internal Server Error" });
    }
};
