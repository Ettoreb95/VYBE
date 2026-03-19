import client from 'prom-client';

const dbMessageLatencyMs = new client.Histogram({
  name: 'db_message_op_ms',
  help: 'DB latency for message operations in ms',
  buckets: [5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000],
});

export function observeMessageOp(startMs) {
  try {
    const duration = Date.now() - startMs;
    dbMessageLatencyMs.observe(duration);
  } catch {}
}

export default { observeMessageOp };
