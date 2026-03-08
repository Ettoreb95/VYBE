import * as Sentry from "@sentry/node";

export const initSentry = () => {
  if (!process.env.SENTRY_DSN) {
    console.warn("[Sentry] SENTRY_DSN not set, skipping init");
    return;
  }

  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.NODE_ENV || "development",
    tracesSampleRate:
      process.env.NODE_ENV === "production" ? 0.2 : 1.0,
    integrations: [
      Sentry.mongooseIntegration(),
    ],
  });

  console.log("[Sentry] initialized");
};

export const sentryErrorHandler = Sentry.expressErrorHandler;
export { Sentry };

