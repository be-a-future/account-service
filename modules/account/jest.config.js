// eslint-disable-next-line @typescript-eslint/no-var-requires
const config = require('../../jest.shared');

module.exports = {
  ...config,
  rootDir: '.',
  roots: ['<rootDir>/src', '<rootDir>/test'],
  collectCoverageFrom: ['src/**/*.ts', '!src/**/__tests__/**', '!src/generated/**'],
  transform: {
    ...config.transform,
    '.+\\.tsx?$': ['ts-jest', { tsconfig: '<rootDir>/tsconfig.test.json' }],
  },
};
