const Sequencer = require('@jest/test-sequencer').default;

function classify(testPath) {
  const p = testPath.toLowerCase();
  if (/(security|swaggerbasicauth|csrf|headers)/.test(p)) return 'security';
  if (/\.unit\.test\.js$/.test(p)) return 'unit';
  if (/(\.service\.test\.js$|\.api\.test\.js$)/.test(p)) return 'integration';
  if (/sprint\d+\.test\.js$/.test(p)) return 'sprint';
  return 'feature';
}

class VybeSequencer extends Sequencer {
  sort(tests) {
    const buckets = {
      security: [],
      unit: [],
      integration: [],
      feature: [],
      sprint: [],
    };
    for (const t of tests) {
      const k = classify(t.path);
      buckets[k].push(t);
    }
    return [
      ...buckets.security,
      ...buckets.unit,
      ...buckets.integration,
      ...buckets.feature,
      ...buckets.sprint,
    ];
  }
}

module.exports = VybeSequencer;
