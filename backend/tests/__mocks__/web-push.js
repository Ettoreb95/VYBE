import { jest } from '@jest/globals';

export const setVapidDetails = jest.fn();
export const sendNotification = jest.fn().mockResolvedValue({ statusCode: 201 });
export const generateVAPIDKeys = jest.fn().mockReturnValue({
  publicKey: 'mock-pub',
  privateKey: 'mock-priv',
});

export default { setVapidDetails, sendNotification, generateVAPIDKeys };
