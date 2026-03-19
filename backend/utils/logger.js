import { context, trace } from '@opentelemetry/api';

function getOtelIds() {
  try {
    const span = trace.getSpan(context.active());
    if (!span) return { traceId: undefined, spanId: undefined };
    const sc = span.spanContext();
    return { traceId: sc.traceId, spanId: sc.spanId };
  } catch {
    return { traceId: undefined, spanId: undefined };
  }
}

function basePrefix(level) {
  const { traceId, spanId } = getOtelIds();
  const ts = new Date().toISOString();
  const tracePart = `traceId=${traceId || '-'}`;
  const spanPart = `spanId=${spanId || '-'}`;
  return `[${level}] ${ts} [${tracePart} ${spanPart}]`;
}

function log(level, consoleMethod, args) {
  // Keep stdout/stderr formatting stable while enriching with trace context
  // Avoid verbose debug in production
  if (level === 'DEBUG' && process.env.NODE_ENV === 'production') return;
  const prefix = basePrefix(level);
  const { traceId, spanId } = getOtelIds();
  const enriched = args.map((arg) => {
    if (arg && typeof arg === 'object' && !(arg instanceof Error)) {
      return {
        ...arg,
        traceId: arg.traceId ?? traceId,
        spanId: arg.spanId ?? spanId,
      };
    }
    return arg;
  });
  // eslint-disable-next-line no-console
  console[consoleMethod](prefix, ...enriched);
}

const logger = {
  info: (...args) => log('INFO', 'log', args),
  warn: (...args) => log('WARN', 'warn', args),
  error: (...args) => log('ERROR', 'error', args),
  debug: (...args) => log('DEBUG', 'log', args),
};

export default logger;
