const path = require("path");
const backendConfig = require("./backend/jest.config.cjs");

module.exports = {
  ...backendConfig,
  rootDir: path.join(__dirname, "backend"),
};
