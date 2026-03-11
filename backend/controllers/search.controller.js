import User from "../models/user.model.js";
import Post from "../models/post.model.js";

export const searchAll = async (req, res) => {
    try {
        const { q, type = 'all', limit = 10, page = 1 } = req.query;

        if (!q || q.length < 2) {
            return res.status(400).json({ error: 'Query troppo corta' });
        }

        const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const safeQ = escapeRegex(q.trim());
        const regex = new RegExp(safeQ, 'i');
        const limitNum = Math.min(parseInt(limit), 50);
        const skip = (parseInt(page) - 1) * limitNum;

        let users = [];
        let threads = [];
        let topics = [];
        const total = { users: 0, threads: 0, topics: 0 };

        if (type === 'all') {
            // Find authors first for thread filtering
            const matchingAuthors = await User.find({ 
                $or: [{ username: regex }, { name: regex }] 
            }).select('_id');
            const authorIds = matchingAuthors.map(u => u._id);

            const [foundUsers, foundThreads, foundTopics] = await Promise.all([
                User.find({ $or: [{ username: regex }, { name: regex }] })
                    .select('username name profession profileImage _id')
                    .limit(limitNum),
                Post.find({ 
                    $or: [
                        { title: regex },
                        { author: { $in: authorIds } }
                    ]
                })
                    .populate('author', 'username name profileImage')
                    .select('content title topic createdAt likes comments engagementScore')
                    .sort({ engagementScore: -1 })
                    .limit(limitNum),
                Post.distinct('topic', { topic: regex })
            ]);

            users = foundUsers;
            threads = foundThreads;
            // Limit topics manually since distinct doesn't support limit/skip directly in the same way
            topics = foundTopics.slice(0, limitNum).map(t => ({ name: t, slug: t.toLowerCase() }));
            
            total.users = users.length;
            total.threads = threads.length;
            total.topics = topics.length;

        } else if (type === 'users') {
            users = await User.find({ $or: [{ username: regex }, { name: regex }] })
                .select('username name profession profileImage _id')
                .limit(limitNum)
                .skip(skip);
            // Count total for pagination if needed, but for now just returning length of result
            total.users = users.length;

        } else if (type === 'threads') {
            // Find authors first for thread filtering
            const matchingAuthors = await User.find({ 
                $or: [{ username: regex }, { name: regex }] 
            }).select('_id');
            const authorIds = matchingAuthors.map(u => u._id);

            threads = await Post.find({ 
                $or: [
                    { title: regex },
                    { author: { $in: authorIds } }
                ]
            })
                .populate('author', 'username name profileImage')
                .select('content title topic createdAt likes comments engagementScore')
                .sort({ engagementScore: -1 })
                .limit(limitNum)
                .skip(skip);
            total.threads = threads.length;

        } else if (type === 'topics') {
            // MongoDB distinct doesn't support skip/limit directly, so we filter in memory for topics
            const distinctTopics = await Post.distinct('topic', { topic: regex });
            const slicedTopics = distinctTopics.slice(skip, skip + limitNum);
            topics = slicedTopics.map(t => ({ name: t, slug: t.toLowerCase() }));
            total.topics = topics.length;
        }

        res.json({
            users,
            threads,
            topics,
            query: q,
            type,
            total
        });

    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};
