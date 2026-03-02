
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
            id: `thread-${i}`,
            author: {
                username: author,
                avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${author}`
            },
            title: `Discussione su ${uniqueTags.join(' e ')} #${i}`,
            excerpt: `Questo è un thread molto interessante che parla di ${uniqueTags[0]} e come sta cambiando il mondo.`,
            tags: uniqueTags,
            metrics: {
                views: Math.floor(Math.random() * 5000) + 100,
                replies: Math.floor(Math.random() * 200) + 5,
                likes: Math.floor(Math.random() * 1000) + 10,
                shares: Math.floor(Math.random() * 100)
            },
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
