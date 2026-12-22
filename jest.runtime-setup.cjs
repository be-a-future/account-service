// Jest 27 does not expose Node's Web Crypto global inside its sandbox.
if (!globalThis.crypto) {
  Object.defineProperty(globalThis, 'crypto', {
    value: require('node:crypto').webcrypto,
    configurable: true,
  });
}
