const init = () => {
  void 0;
};

const captureException = (error, context = {}) => {
  if (import.meta.env.DEV) {
    console.error('[Monitoring] Exception captured:', error, context);
  }
};

const captureMessage = (message, level = 'info') => {
  if (import.meta.env.DEV) {
    console.log(`[Monitoring] ${level.toUpperCase()}: ${message}`);
  }
};

export default {
  init,
  captureException,
  captureMessage,
};
