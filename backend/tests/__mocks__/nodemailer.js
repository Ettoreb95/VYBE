import { jest } from '@jest/globals';

const calls = {
  createTransport: [],
  sendMail: [],
};

const state = { fail: false };

const createTransport = jest.fn(() => {
  const transport = {
    sendMail: async (options) => {
      if (state.fail) {
        throw new Error('Timeout');
      }
      calls.sendMail.push(options);
      return { messageId: 'mock-id' };
    },
    verify: async () => true,
  };
  calls.createTransport.push({});
  return transport;
});

export default { createTransport };
export { createTransport, calls, state };
