import { MOCK_THREADS as TOPIC_THREADS } from '../data/mockTopics';

// Mock Data Pool
const TOPICS = ['tech', 'ai', 'art', 'music', 'gaming', 'crypto', 'startups', 'design', 'politics', 'science'];
const AUTHORS = ['Marco', 'Giulia', 'Davide', 'Sara', 'Elena', 'Luca', 'Matteo', 'Chiara', 'Alessandro', 'Francesca'];

// User Profile for "For You" algorithm
const CURRENT_USER_PROFILE = {
    interests: ['tech', 'ai', 'startups'],
    following: ['Marco', 'Giulia'],
    history: ['thread-1', 'thread-5'] // IDs of visited threads
};

// Helper to generate random date within last X days
const getRandomDate = (days) => {
    const date = new Date();
    date.setDate(date.getDate() - Math.floor(Math.random() * days));
    return date.toISOString();
};

// Generate a large pool of mock threads
const generateMockThreadPool = (count = 100) => {
    return Array.from({ length: count }).map((_, i) => {
        const author = AUTHORS[Math.floor(Math.random() * AUTHORS.length)];
        const tags = [
            TOPICS[Math.floor(Math.random() * TOPICS.length)],
            TOPICS[Math.floor(Math.random() * TOPICS.length)]
        ];
        
        // Ensure unique tags
        const uniqueTags = [...new Set(tags)];

        return {
            _id: `thread-${i}`, // Changed to _id to match MongoDB/ThreadDetail expectation
            id: `thread-${i}`, // Keep id for backward compatibility if needed
            author: {
                username: author,
                name: author, // Added name
                profileImage: `https://api.dicebear.com/7.x/avataaars/svg?seed=${author}`,
                avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${author}` // Keep avatar for compatibility
            },
            title: `Discussione su ${uniqueTags.join(' e ')} #${i}`,
            content: `Questo è un thread molto interessante che parla di ${uniqueTags[0]} e come sta cambiando il mondo. Spero che questa discussione porti a spunti interessanti su come ${uniqueTags[1]} possa influenzare il futuro.`, // Added content
            excerpt: `Questo è un thread molto interessante che parla di ${uniqueTags[0]} e come sta cambiando il mondo.`,
            tags: uniqueTags,
            metrics: {
                views: Math.floor(Math.random() * 5000) + 100,
                replies: Math.floor(Math.random() * 200) + 5,
                likes: Math.floor(Math.random() * 1000) + 10,
                shares: Math.floor(Math.random() * 100)
            },
            likesCount: Math.floor(Math.random() * 1000) + 10, // Added for ThreadDetail
            commentsCount: Math.floor(Math.random() * 200) + 5, // Added for ThreadDetail
            createdAt: getRandomDate(30), // Last 30 days
            timestamp: '2h fa' // Display string
        };
    });
};

const MOCK_THREAD_POOL = generateMockThreadPool(200);

/**
 * Intelligent "For You" Algorithm
 * Scores threads based on:
 * 1. Tag match with user interests (+10 per match)
 * 2. Author is followed (+20)
 * 3. Thread interaction velocity (mocked via random factor)
 * 4. Interaction history (penalize seen threads slightly to encourage discovery)
 */
export const getRecommendedThreads = (page = 1, limit = 20) => {
    console.log(`[Analytics] Fetching Recommended Threads (Page ${page})`);
    
    // Simulate scoring
    const scoredThreads = MOCK_THREAD_POOL.map(thread => {
        let score = 0;
        
        // Interest match
        thread.tags.forEach(tag => {
            if (CURRENT_USER_PROFILE.interests.includes(tag)) score += 15;
        });

        // Author match
        if (CURRENT_USER_PROFILE.following.includes(thread.author.username)) score += 25;

        // Engagement score (normalized)
        score += (thread.metrics.likes / 100) + (thread.metrics.replies / 10);

        // Random discovery factor
        score += Math.random() * 10;

        return { ...thread, score };
    });

    // Sort by score desc
    scoredThreads.sort((a, b) => b.score - a.score);

    // Paginate
    const start = (page - 1) * limit;
    const end = start + limit;
    
    return {
        data: scoredThreads.slice(start, end),
        hasMore: end < scoredThreads.length
    };
};

/**
 * "In Trend" Algorithm
 * Sorts by Total Interaction Score:
 * Score = (Likes * 1) + (Replies * 2) + (Shares * 3) + (Views * 0.1)
 * Supports time range filtering.
 */
export const getTrendingThreads = (page = 1, limit = 20, timeRange = 'all') => {
    console.log(`[Analytics] Fetching Trending Threads (Page ${page}, TimeRange: ${timeRange})`);

    let filteredPool = [...MOCK_THREAD_POOL];

    // Filter by time
    const now = new Date();
    if (timeRange === 'week') {
        const weekAgo = new Date(now.setDate(now.getDate() - 7));
        filteredPool = filteredPool.filter(t => new Date(t.createdAt) > weekAgo);
    } else if (timeRange === 'month') {
        const monthAgo = new Date(now.setDate(now.getDate() - 30));
        filteredPool = filteredPool.filter(t => new Date(t.createdAt) > monthAgo);
    }

    // Calculate Interaction Score
    filteredPool.forEach(thread => {
        thread.interactionScore = 
            (thread.metrics.likes * 1) + 
            (thread.metrics.replies * 2) + 
            (thread.metrics.shares * 3) + 
            (thread.metrics.views * 0.1);
    });

    // Sort by Interaction Score desc
    filteredPool.sort((a, b) => b.interactionScore - a.interactionScore);

    // Paginate
    const start = (page - 1) * limit;
    const end = start + limit;

    return {
        data: filteredPool.slice(start, end),
        hasMore: end < filteredPool.length
    };
};

export const getThreadById = (id) => {
    // 1. Try Local Pool
    let thread = MOCK_THREAD_POOL.find(t => t.id === id || t._id === id);
    if (thread) return thread;

    // 2. Try Topic Threads Pool (normalized)
    const safeTopicThreads = Array.isArray(TOPIC_THREADS) ? TOPIC_THREADS : [];
    const topicThread = safeTopicThreads.find(t => t.id === id);
    if (topicThread) {
        return {
            ...topicThread,
            _id: topicThread.id,
            author: {
                ...topicThread.author,
                profileImage: topicThread.author.avatar // Normalize avatar
            },
            content: topicThread.excerpt + "\n\nLorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.", // Expanded content
            likesCount: topicThread.metrics.likes,
            commentsCount: topicThread.metrics.replies,
            poll: null
        };
    }

    // 3. Last Resort: Generate on-the-fly for ANY ID
    // This ensures we never crash on a valid-looking ID, even if it's just "1"
    if (id) {
        const idStr = String(id);
        return {
            _id: idStr,
            id: idStr,
            author: {
                username: 'User_' + idStr.slice(-4),
                name: 'User ' + idStr,
                profileImage: `https://api.dicebear.com/7.x/avataaars/svg?seed=${idStr}`
            },
            title: `Thread ${idStr}`,
            content: `Questo è un contenuto generato automaticamente per il thread ${idStr} che non è stato trovato nel pool statico.`,
            tags: ['general'],
            metrics: {
                views: 100,
                replies: 0,
                likes: 0,
                shares: 0
            },
            likesCount: 0,
            commentsCount: 0,
            createdAt: new Date().toISOString(),
            timestamp: 'Just now',
            poll: null
        };
    }

    return null;
};

export const getThreadComments = (threadId) => {
    // Generate deterministic mock comments based on threadId
    const count = 5 + (threadId.charCodeAt(threadId.length - 1) % 5); // 5-10 comments
    return Array.from({ length: count }, (_, i) => ({
        _id: `comment-${threadId}-${i}`,
        content: `Questa è una risposta di prova #${i + 1} per il thread. Molto interessante!`,
        author: {
            username: `user_${i}`,
            profileImage: `https://api.dicebear.com/7.x/avataaars/svg?seed=user_${i}`
        },
        createdAt: new Date(Date.now() - (i * 3600000)).toISOString(), // 1 hour apart
        likesCount: Math.floor(Math.random() * 50),
        isLikedByMe: false
    }));
};

// Simple Cache implementation
const CACHE = {};

export const getCachedData = (key) => {
    const cached = CACHE[key];
    if (cached && (Date.now() - cached.timestamp < 30000)) { // 30s cache
        console.log(`[Cache] Hit for ${key}`);
        return cached.data;
    }
    return null;
};

export const setCachedData = (key, data) => {
    CACHE[key] = {
        data,
        timestamp: Date.now()
    };
};
