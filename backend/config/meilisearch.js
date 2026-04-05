import logger from '../utils/logger.js';

let client = {
  health: async () => {
    throw new Error('MEILI_UNAVAILABLE');
  },
  index: () => ({
    search: async () => {
      throw new Error('MEILI_UNAVAILABLE');
    },
    updateSettings: async () => {},
    addDocuments: async () => {},
    deleteDocument: async () => {},
    deleteDocuments: async () => {},
  }),
  getIndex: async () => {
    throw new Error('MEILI_UNAVAILABLE');
  },
  createIndex: async () => {
    throw new Error('MEILI_UNAVAILABLE');
  },
};

export async function initMeilisearch() {
  try {
    const { MeiliSearch } = await import('meilisearch');
    client = new MeiliSearch({
      host: process.env.MEILI_HOST || 'http://localhost:7700',
      apiKey: process.env.MEILI_MASTER_KEY || 'masterKey',
    });
    await client.health();

    const ensureIndex = async (name, primaryKey) => {
      try {
        return await client.getIndex(name);
      } catch {
        return await client.createIndex(name, { primaryKey });
      }
    };

    const usersIndex = await ensureIndex('users', 'id');
    await usersIndex.updateSettings({
      searchableAttributes: ['username', 'name', 'bio', 'profession'],
      filterableAttributes: ['isVerified', 'createdAt'],
      sortableAttributes: ['createdAt', 'followersCount'],
      displayedAttributes: [
        'id',
        'username',
        'name',
        'profileImage',
        'bio',
        'profession',
        'isVerified',
      ],
    });

    const postsIndex = await ensureIndex('posts', 'id');
    await postsIndex.updateSettings({
      searchableAttributes: ['content', 'topic'],
      filterableAttributes: ['createdAt', 'likesCount', 'engagementScore'],
      sortableAttributes: ['createdAt', 'likesCount', 'engagementScore'],
      displayedAttributes: [
        'id',
        'content',
        'author',
        'createdAt',
        'likesCount',
        'engagementScore',
      ],
    });

    logger.info('Meilisearch initialized successfully');
  } catch (err) {
    logger.warn('Meilisearch not available, search disabled', { error: err.message });
  }
}

export default client;
