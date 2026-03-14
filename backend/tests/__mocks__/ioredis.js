// Minimal ioredis mock to prevent real TCP connections during tests
class Redis {
  constructor(opts = {}) {
    this.opts = opts;
    this.status = 'ready';
  }
  on() {}
  connect() {
    return Promise.resolve();
  }
  quit() {
    return Promise.resolve();
  }
  get() {
    return Promise.resolve(null);
  }
  set() {
    return Promise.resolve('OK');
  }
  incr() {
    return Promise.resolve(1);
  }
  expire() {
    return Promise.resolve(1);
  }
  sendCommand() {
    return Promise.resolve('OK');
  }
}

module.exports = Redis;
module.exports.default = Redis;
