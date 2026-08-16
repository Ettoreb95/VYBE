import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { validateEnv } = require('../../scripts/validate-env.js');

export { validateEnv };
export default validateEnv;
