process.env.TZ = 'CET';

module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  setupFiles: [require.resolve('./jest.runtime-setup.cjs')],
  transform: {
    '.+\\.tsx?$': 'ts-jest',
    '^.+\\.m?js$': require.resolve('./jest.esm-transformer.cjs'),
  },
  transformIgnorePatterns: ['/node_modules/(?!uuid/|color/|color-convert/|color-name/|color-string/)'],
  testRegex: '\\.spec\\.ts',
  reporters: ['default', 'jest-junit'],
};
