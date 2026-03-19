export async function getTracer() {
  const { trace } = await import('@opentelemetry/api');
  return trace.getTracer('vybe-backend');
}

export async function withActiveSpan(name, fn, attributes) {
  const { trace, SpanStatusCode } = await import('@opentelemetry/api');
  const tracer = trace.getTracer('vybe-backend');
  return tracer.startActiveSpan(name, async (span) => {
    if (attributes) {
      for (const [k, v] of Object.entries(attributes)) span.setAttribute(k, v);
    }
    try {
      const res = await fn(span);
      span.setStatus({ code: SpanStatusCode.OK });
      return res;
    } catch (err) {
      span.setStatus({ code: SpanStatusCode.ERROR, message: String(err?.message ?? err) });
      try {
        span.recordException(err);
      } catch {}
      throw err;
    } finally {
      span.end();
    }
  });
}

// Helper V1.1: crea span figlio, esegue fn e gestisce errori
export async function withSpan(name, fn, attributes) {
  return withActiveSpan(name, fn, attributes);
}

export async function startSpan(name, attributes) {
  const { trace } = await import('@opentelemetry/api');
  const tracer = trace.getTracer('vybe-backend');
  const span = tracer.startSpan(name);
  if (attributes) {
    for (const [k, v] of Object.entries(attributes)) span.setAttribute(k, v);
  }
  return span;
}
