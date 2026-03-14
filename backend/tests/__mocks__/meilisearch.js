// Mock per meilisearch compatibile con import { MeiliSearch } from 'meilisearch'
import { jest } from '@jest/globals';

class MeiliSearch {
  constructor(opts = {}) {
    this.opts = opts;
  }
  index(name) {
    return {
      addDocuments: jest.fn().mockResolvedValue({ taskUid: 1 }),
      updateDocuments: jest.fn().mockResolvedValue({ taskUid: 2 }),
      deleteDocument: jest.fn().mockResolvedValue({ taskUid: 3 }),
      deleteDocuments: jest.fn().mockResolvedValue({ taskUid: 4 }),
      search: jest.fn().mockResolvedValue({ hits: [], totalHits: 0 }),
      waitForTask: jest.fn().mockResolvedValue({ status: 'succeeded' }),
      getSettings: jest.fn().mockResolvedValue({}),
      updateSettings: jest.fn().mockResolvedValue({ taskUid: 5 }),
    };
  }
  async health() {
    return { status: 'available' };
  }
}

export { MeiliSearch };
export default { MeiliSearch };
