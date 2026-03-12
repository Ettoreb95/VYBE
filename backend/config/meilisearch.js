import { MeiliSearch } from 'meilisearch';
import logger from '../utils/logger.js';

const client = new MeiliSearch({
  host: process.env.MEILI_HOST || 'http://localhost:7700',
  apiKey: process.env.MEILI_MASTER_KEY || 'masterKey',
});

export async function initMeilisearch() {
  try {
    await client.health();

    const usersIndex = client.index('users');
    await usersIndex.updateSettings({
      searchableAttributes: ['username', 'name', 'bio', 'profession'],
      filterableAttributes: ['isVerified', 'createdAt'],
      sortableAttributes: ['createdAt', 'followersCount'],
      displayedAttributes: [
        '_id',
        'username',
        'name',
        'profileImage',
        'bio',
        'profession',
        'isVerified',
      ],
    });

    const postsIndex = client.index('posts');
    await postsIndex.updateSettings({
      searchableAttributes: ['content', 'topic'],
      filterableAttributes: ['createdAt', 'likesCount'],
      sortableAttributes: ['createdAt', 'likesCount', 'engagementScore'],
      displayedAttributes: ['_id', 'content', 'author', 'createdAt', 'likesCount'],
    });

    logger.info('Meilisearch initialized successfully');
  } catch (err) {
    logger.warn('Meilisearch not available, search disabled', { error: err.message });
  }
}

export default client;
