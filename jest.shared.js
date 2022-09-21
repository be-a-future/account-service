process.env.TZ = 'CET';

module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  transform: {
    '.+\\.tsx?$': 'ts-jest',
  },
  testRegex: '\\.spec\\.ts',
  reporters: ['default', 'jest-junit'],
};
