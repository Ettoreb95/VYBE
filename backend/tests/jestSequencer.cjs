const Sequencer = require('@jest/test-sequencer').default;

const HEAVY_SUITES = [
  'posts.test.js',
  'comments.test.js',
  'notification.test.js',
  'message.test.js',
];

class VybeSequencer extends Sequencer {
  sort(tests) {
    const light = tests.filter((t) => !HEAVY_SUITES.some((name) => t.path.endsWith(name)));
    const heavy = tests.filter((t) => HEAVY_SUITES.some((name) => t.path.endsWith(name)));
    return [...light, ...heavy];
  }
}

module.exports = VybeSequencer;
