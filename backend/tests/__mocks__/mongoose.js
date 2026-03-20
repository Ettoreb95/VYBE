// Mock mongoose per evitare connessioni reali al DB durante i test unitari
// MongoDB e' gestito da mongodb-memory-server in setup.js per i test di integrazione
import { jest } from '@jest/globals';

const mockSchema = {
  add: jest.fn(),
  index: jest.fn(),
  virtual: jest.fn().mockReturnValue({ get: jest.fn(), set: jest.fn() }),
  pre: jest.fn(),
  post: jest.fn(),
  set: jest.fn(),
  plugin: jest.fn(),
  path: jest.fn().mockReturnValue({ index: jest.fn() }),
  statics: {},
  methods: {},
};

const mockModel = {
  find: jest.fn().mockResolvedValue([]),
  findOne: jest.fn().mockResolvedValue(null),
  findById: jest.fn().mockResolvedValue(null),
  findByIdAndUpdate: jest.fn().mockResolvedValue(null),
  findByIdAndDelete: jest.fn().mockResolvedValue(null),
  findOneAndUpdate: jest.fn().mockResolvedValue(null),
  create: jest.fn().mockResolvedValue({}),
  save: jest.fn().mockResolvedValue({}),
  deleteOne: jest.fn().mockResolvedValue({ deletedCount: 1 }),
  deleteMany: jest.fn().mockResolvedValue({ deletedCount: 0 }),
  countDocuments: jest.fn().mockResolvedValue(0),
  updateOne: jest.fn().mockResolvedValue({ modifiedCount: 1 }),
  updateMany: jest.fn().mockResolvedValue({ modifiedCount: 0 }),
  aggregate: jest.fn().mockResolvedValue([]),
  populate: jest.fn().mockReturnThis(),
  lean: jest.fn().mockReturnThis(),
  select: jest.fn().mockReturnThis(),
  sort: jest.fn().mockReturnThis(),
  skip: jest.fn().mockReturnThis(),
  limit: jest.fn().mockReturnThis(),
  exec: jest.fn().mockResolvedValue([]),
};

const mongoose = {
  connect: jest.fn().mockResolvedValue(true),
  disconnect: jest.fn().mockResolvedValue(true),
  connection: {
    on: jest.fn(),
    once: jest.fn(),
    readyState: 1,
    db: { databaseName: 'test' },
  },
  Schema: jest.fn().mockImplementation(() => mockSchema),
  model: jest.fn().mockReturnValue(mockModel),
  Types: {
    ObjectId: jest.fn().mockImplementation((id) => id || 'mock-object-id'),
  },
  isValidObjectId: jest.fn().mockReturnValue(true),
};

// Supporto sia default che named exports
export default mongoose;
export const { connect, disconnect, Schema, model, Types, isValidObjectId } = mongoose;
