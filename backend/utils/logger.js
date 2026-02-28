const getTimestamp = () => new Date().toISOString();

const formatMessage = (level, message, meta = {}) => {
    return JSON.stringify({
        timestamp: getTimestamp(),
        level,
        message,
        ...meta
    });
};

const logger = {
    info: (message, meta) => {
        console.log(formatMessage('INFO', message, meta));
    },
    warn: (message, meta) => {
        console.warn(formatMessage('WARN', message, meta));
    },
    error: (message, meta) => {
        console.error(formatMessage('ERROR', message, meta));
    },
    http: (message, meta) => {
        console.log(formatMessage('HTTP', message, meta));
    }
};

export default logger;
