import User from "../models/user.model.js";
import { sanitizeUser } from "../utils/sanitizeUser.js";

export const getSettings = async (req, res) => {
    try {
        const user = await User.findById(req.userId);
        if (!user) {
            return res.status(404).json({ success: false, message: "User not found" });
        }

        const settings = {
            privacySettings: user.privacySettings,
            notificationSettings: user.notificationSettings,
            uiPrefs: user.uiPrefs
        };

        res.status(200).json({ success: true, settings });
    } catch (error) {
        console.error("Error in getSettings:", error.message);
        res.status(500).json({ success: false, message: "Internal Server Error" });
    }
};

export const updateSettings = async (req, res) => {
    try {
        const { privacySettings, notificationSettings, uiPrefs } = req.body;
        const user = await User.findById(req.userId);
        if (!user) {
            return res.status(404).json({ success: false, message: "User not found" });
        }

        if (privacySettings) user.privacySettings = { ...user.privacySettings, ...privacySettings };
        if (notificationSettings) user.notificationSettings = { ...user.notificationSettings, ...notificationSettings };
        if (uiPrefs) user.uiPrefs = { ...user.uiPrefs, ...uiPrefs };

        await user.save();

        res.status(200).json({ 
            success: true, 
            message: "Settings updated successfully",
            settings: {
                privacySettings: user.privacySettings,
                notificationSettings: user.notificationSettings,
                uiPrefs: user.uiPrefs
            }
        });
    } catch (error) {
        console.error("Error in updateSettings:", error.message);
        res.status(500).json({ success: false, message: "Internal Server Error" });
    }
};

export const updateProfile = async (req, res) => {
    try {
        const { name, bio, profession, gender, username } = req.body;
        const user = await User.findById(req.userId);
        if (!user) {
            return res.status(404).json({ success: false, message: "User not found" });
        }

        if (username && username !== user.username) {
            const existingUser = await User.findOne({ username });
            if (existingUser) {
                return res.status(400).json({ success: false, message: "Username already taken" });
            }
            user.username = username;
        }

        if (name !== undefined) user.name = name;
        if (bio !== undefined) user.bio = bio;
        if (profession !== undefined) user.profession = profession;
        if (gender !== undefined) user.gender = gender;
        
        if (req.body.profileImage) user.profileImage = req.body.profileImage;

        await user.save();

        res.status(200).json({ 
            success: true, 
            message: "Profile updated successfully", 
            user: sanitizeUser(user) 
        });
    } catch (error) {
        console.error("Error in updateProfile:", error.message);
        res.status(500).json({ success: false, message: "Internal Server Error" });
    }
};

export const checkUsername = async (req, res) => {
    try {
        const { username } = req.query;
        if (!username) return res.status(400).json({ available: false, message: "Username required" });

        const user = await User.findOne({ username });
        if (user) {
            return res.status(200).json({ available: false });
        }
        res.status(200).json({ available: true });
    } catch (error) {
        res.status(500).json({ available: false, message: error.message });
    }
};

export const getUserProfile = async (req, res) => {
    try {
        const { username } = req.params;
        const user = await User.findOne({ username });

        if (!user) {
            return res.status(404).json({ success: false, message: "User not found" });
        }

        const stats = {
            postsCount: 0, // Will be populated in frontend or via aggregation
            followersCount: user.followers ? user.followers.length : 0,
            followingCount: user.following ? user.following.length : 0
        };

        let isFollowing = false;
        if (req.userId) {
             const currentUser = await User.findById(req.userId);
             if (currentUser && currentUser.following.includes(user._id)) {
                 isFollowing = true;
             }
        }

        res.status(200).json({
            success: true,
            user: sanitizeUser(user),
            stats,
            isFollowing
        });

    } catch (error) {
        console.error("Get User Profile Error:", error.message);
        res.status(500).json({ success: false, message: "Internal Server Error" });
    }
};

export const followUser = async (req, res) => {
    try {
        const { id } = req.params;
        const currentUserId = req.userId;

        if (id === currentUserId) {
             return res.status(400).json({ success: false, message: "You cannot follow yourself" });
        }

        const userToFollow = await User.findById(id);
        const currentUser = await User.findById(currentUserId);

        if (!userToFollow || !currentUser) {
            return res.status(404).json({ success: false, message: "User not found" });
        }

        if (currentUser.following.includes(id)) {
             return res.status(400).json({ success: false, message: "You are already following this user" });
        }

        currentUser.following.push(id);
        userToFollow.followers.push(currentUserId);

        await Promise.all([currentUser.save(), userToFollow.save()]);

        res.status(200).json({ success: true, message: "User followed successfully" });

    } catch (error) {
         console.error("Follow User Error:", error.message);
         res.status(500).json({ success: false, message: "Internal Server Error" });
    }
};

export const unfollowUser = async (req, res) => {
    try {
        const { id } = req.params;
        const currentUserId = req.userId;

        const userToUnfollow = await User.findById(id);
        const currentUser = await User.findById(currentUserId);

         if (!userToUnfollow || !currentUser) {
            return res.status(404).json({ success: false, message: "User not found" });
        }

        if (!currentUser.following.includes(id)) {
            return res.status(400).json({ success: false, message: "You are not following this user" });
        }

        currentUser.following = currentUser.following.filter(userId => userId.toString() !== id);
        userToUnfollow.followers = userToUnfollow.followers.filter(userId => userId.toString() !== currentUserId);

        await Promise.all([currentUser.save(), userToUnfollow.save()]);

        res.status(200).json({ success: true, message: "User unfollowed successfully" });

    } catch (error) {
        console.error("Unfollow User Error:", error.message);
        res.status(500).json({ success: false, message: "Internal Server Error" });
    }
};

export const getFollowers = async (req, res) => {
    try {
        const { id } = req.params;
        const user = await User.findById(id).populate("followers", "username name profileImage profession");
        if (!user) {
            return res.status(404).json({ success: false, message: "User not found" });
        }
        res.status(200).json({ success: true, users: user.followers });
    } catch (error) {
        console.error("Get Followers Error:", error.message);
        res.status(500).json({ success: false, message: "Internal Server Error" });
    }
};

export const getFollowing = async (req, res) => {
    try {
        const { id } = req.params;
        const user = await User.findById(id).populate("following", "username name profileImage profession");
        if (!user) {
            return res.status(404).json({ success: false, message: "User not found" });
        }
        res.status(200).json({ success: true, users: user.following });
    } catch (error) {
        console.error("Get Following Error:", error.message);
        res.status(500).json({ success: false, message: "Internal Server Error" });
    }
};

export const searchUsers = async (req, res) => {
    try {
        const { q } = req.query;
        if (!q) return res.status(400).json({ success: false, message: "Query required" });

        const users = await User.find({
            $or: [
                { username: { $regex: q, $options: "i" } },
                { name: { $regex: q, $options: "i" } }
            ]
        }).select("username name profileImage profession").limit(20);

        res.status(200).json({ success: true, users });
    } catch (error) {
        console.error("Search Users Error:", error.message);
        res.status(500).json({ success: false, message: "Internal Server Error" });
    }
};
