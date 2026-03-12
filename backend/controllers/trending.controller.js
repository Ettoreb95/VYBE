import { getTrending } from '../utils/trending.js';

export async function getTrendingHashtags(req, res, next) {
  try {
    const { window = '24h' } = req.query;
    const limit = Math.min(parseInt(req.query.limit || '10', 10) || 10, 50);
    const w = window === '1h' ? '1h' : '24h';
    const trending = await getTrending(w, limit);
    res.status(200).json({
      success: true,
      message: 'Trending fetched',
      window: w,
      trending,
    });
  } catch (error) {
    next(error);
  }
}
