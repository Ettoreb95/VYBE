import { jest } from '@jest/globals';

export const io = {
  to: jest.fn().mockReturnThis(),
  emit: jest.fn(),
};

export const getReceiverSocketId = jest.fn(() => 'test-socket-id');

export default { io, getReceiverSocketId };
