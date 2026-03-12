import meiliClient from '../config/meilisearch.js';
import logger from './logger.js';

export async function indexUser(user) {
  try {
    await meiliClient.index('users').addDocuments([
      {
        id: user._id.toString(),
        username: user.username,
        name: user.name,
        bio: user.bio || '',
        profession: user.profession || '',
        profileImage: user.profileImage || '',
        isVerified: user.isVerified || false,
      },
    ]);
  } catch (err) {
    logger.warn('Failed to index user in Meilisearch', { userId: user._id, error: err.message });
  }
}

export async function indexPost(post) {
  try {
    await meiliClient.index('posts').addDocuments([
      {
        id: post._id.toString(),
        content: post.content || '',
        topic: post.topic || '',
        author: post.author?.username || '',
        createdAt: post.createdAt,
        likesCount: post.likesCount || 0,
      },
    ]);
  } catch (err) {
    logger.warn('Failed to index post in Meilisearch', { postId: post._id, error: err.message });
  }
}

export async function removeFromIndex(indexName, id) {
  try {
    await meiliClient.index(indexName).deleteDocument(id.toString());
  } catch (err) {
    logger.warn('Failed to remove from Meilisearch index', { indexName, id, error: err.message });
  }
}
