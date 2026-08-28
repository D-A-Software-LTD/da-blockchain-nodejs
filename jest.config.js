module.exports = {
  testEnvironment: "node",
  coverageDirectory: "coverage",
  collectCoverageFrom: [
    "src/**/*.js",
    "!src/server.js",
  ],
  testMatch: [
    "**/test/api/**/*.test.js",
  ],
  verbose: true,
};
