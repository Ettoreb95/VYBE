import meiliClient from '../config/meilisearch.js';
import logger from './logger.js';
import User from '../models/user.model.js';
import Post from '../models/post.model.js';

export async function indexUser(user) {
  try {
    if (user.isBanned) return;
    if (user.privacy && user.privacy.indexableBySearch === false) return;
    await meiliClient.index('users').addDocuments([
      {
        id: user._id.toString(),
        username: user.username,
        name: user.name,
        bio: user.bio || '',
        profession: user.profession || '',
        profileImage: user.profileImage || '',
        isVerified: user.isVerified || false,
        createdAt: user.createdAt,
        followersCount: Array.isArray(user.followers) ? user.followers.length : 0,
      },
    ]);
  } catch (err) {
    logger.warn('Failed to index user in Meilisearch', { userId: user._id, error: err.message });
  }
}

export async function indexPost(post) {
  try {
    if (post.status && post.status !== 'published') return;
    if (post.moderationFlag) return;
    await meiliClient.index('posts').addDocuments([
      {
        id: post._id.toString(),
        content: post.content || '',
        topic: post.topic || '',
        author: post.author?.username || '',
        createdAt: post.createdAt,
        likesCount: Array.isArray(post.likes) ? post.likes.length : post.likesCount || 0,
        engagementScore: post.engagementScore || 0,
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

export async function initialSyncMeili() {
  try {
    await meiliClient.health();
  } catch (err) {
    logger.warn('Meilisearch initial sync skipped, client unavailable', { error: err.message });
    return;
  }
  try {
    const usersCursor = User.find({
      isBanned: false,
      'privacy.indexableBySearch': true,
    })
      .select('username name bio profession profileImage isVerified createdAt followers')
      .cursor();

    const usersBatch = [];
    for await (const u of usersCursor) {
      usersBatch.push({
        id: u._id.toString(),
        username: u.username,
        name: u.name,
        bio: u.bio || '',
        profession: u.profession || '',
        profileImage: u.profileImage || '',
        isVerified: u.isVerified || false,
        createdAt: u.createdAt,
        followersCount: Array.isArray(u.followers) ? u.followers.length : 0,
      });
      if (usersBatch.length >= 1000) {
        await meiliClient.index('users').addDocuments(usersBatch);
        usersBatch.length = 0;
      }
    }
    if (usersBatch.length) {
      await meiliClient.index('users').addDocuments(usersBatch);
    }

    const postsCursor = Post.find({
      status: 'published',
      moderationFlag: false,
    })
      .select('content topic author createdAt likes engagementScore')
      .populate('author', 'username')
      .cursor();

    const postsBatch = [];
    for await (const p of postsCursor) {
      postsBatch.push({
        id: p._id.toString(),
        content: p.content || '',
        topic: p.topic || '',
        author: p.author?.username || '',
        createdAt: p.createdAt,
        likesCount: Array.isArray(p.likes) ? p.likes.length : 0,
        engagementScore: p.engagementScore || 0,
      });
      if (postsBatch.length >= 1000) {
        await meiliClient.index('posts').addDocuments(postsBatch);
        postsBatch.length = 0;
      }
    }
    if (postsBatch.length) {
      await meiliClient.index('posts').addDocuments(postsBatch);
    }
    logger.info('Meilisearch initial sync completed');
  } catch (err) {
    logger.error('Meilisearch initial sync failed', { error: err.message });
  }
}

export async function syncUserCreateOrUpdate(user) {
  await indexUser(user);
}

export async function syncUserDelete(userId) {
  await removeFromIndex('users', userId);
}

export async function syncPostCreateOrUpdate(post) {
  await indexPost(post);
}

export async function syncPostDelete(postId) {
  await removeFromIndex('posts', postId);
}
