const { createRequire } = require('node:module');
const resolveFromExpo = createRequire(require.resolve('expo/package.json')).resolve;

module.exports = {
  testEnvironment: 'node',
  roots: ['<rootDir>/features'],
  transform: { '^.+\\.[jt]sx?$': ['babel-jest', { presets: [resolveFromExpo('babel-preset-expo')] }] },
};
