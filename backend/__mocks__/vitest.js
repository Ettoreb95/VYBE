// Shim vitest → jest per i test scritti con vitest che girano sotto jest
const { jest } = require('@jest/globals');

module.exports = {
  vi: {
    fn: jest.fn,
    spyOn: jest.spyOn,
    mock: jest.mock,
    clearAllMocks: jest.clearAllMocks,
    resetAllMocks: jest.resetAllMocks,
    restoreAllMocks: jest.restoreAllMocks,
  },
  describe,
  it,
  test,
  expect,
  beforeEach,
  afterEach,
  beforeAll,
  afterAll,
};
