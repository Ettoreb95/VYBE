import { jest } from '@jest/globals';

const client = {
  on: jest.fn(),
  connect: jest.fn().mockResolvedValue(),
  disconnect: jest.fn().mockResolvedValue(),
  get: jest.fn(),
  set: jest.fn(),
  del: jest.fn(),
  setEx: jest.fn(),
  sendCommand: jest.fn().mockResolvedValue('mock-sha'),
};

export const cache = {
  get: jest.fn(),
  set: jest.fn(),
  del: jest.fn(),
};

export default client;
