import { startupEnvironment } from '../../test/startupEnvironment';
import { getEnvironment } from '../environment';

describe('startup cookie configuration', () => {
  const startWithEnvironment = (overrides: NodeJS.ProcessEnv = {}) => {
    const startServer = jest.fn();
    jest.isolateModules(() => {
      jest.doMock('../environment', () => ({ getEnvironment: () => getEnvironment({ ...startupEnvironment, ...overrides }) }));
      jest.doMock('../server', () => ({ __esModule: true, default: startServer }));
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      require('../index');
    });
    return startServer;
  };

  afterEach(() => {
    jest.dontMock('../environment');
    jest.dontMock('../server');
  });

  it('should reject cross-site cookies without HTTPS before starting the server', () => {
    expect(() => startWithEnvironment({ REFRESH_TOKEN_COOKIE_SAME_SITE: 'none', REFRESH_TOKEN_COOKIE_SECURE: 'false' })).toThrow('SameSite=None require Secure=true');
  });

  it('should accept cross-site cookies with HTTPS', () => {
    const startServer = startWithEnvironment({ REFRESH_TOKEN_COOKIE_SAME_SITE: 'none' });
    expect(startServer).toHaveBeenCalledWith(expect.objectContaining({ refreshToken: expect.objectContaining({ cookieSameSite: 'none', cookieSecure: true }) }));
  });

  it('should default SameSite to lax and accept explicitly configured HTTP cookies', () => {
    const startServer = startWithEnvironment({ REFRESH_TOKEN_COOKIE_SECURE: 'false' });
    expect(startServer).toHaveBeenCalledWith(expect.objectContaining({ refreshToken: expect.objectContaining({ cookieSameSite: 'lax', cookieSecure: false }) }));
  });

  it('should reject a missing Secure setting before starting the server', () => {
    expect(() => startWithEnvironment({ REFRESH_TOKEN_COOKIE_SECURE: undefined })).toThrow('Missing env variables: REFRESH_TOKEN_COOKIE_SECURE.');
  });

  it('should allow refresh tokens to remain disabled without cookie settings', () => {
    const startServer = startWithEnvironment({ REFRESH_TOKEN_SECRET: undefined, REFRESH_TOKEN_COOKIE_SECURE: undefined });
    expect(startServer).toHaveBeenCalledWith(expect.objectContaining({ refreshToken: undefined }));
  });

  it('should accept strict same-site cookies', () => {
    const startServer = startWithEnvironment({ REFRESH_TOKEN_COOKIE_SAME_SITE: 'strict' });
    expect(startServer).toHaveBeenCalledWith(expect.objectContaining({ refreshToken: expect.objectContaining({ cookieSameSite: 'strict', cookieSecure: true }) }));
  });

  it('should reject an invalid Secure setting', () => {
    expect(() => startWithEnvironment({ REFRESH_TOKEN_COOKIE_SECURE: 'yes' })).toThrow('REFRESH_TOKEN_COOKIE_SECURE must be one of: true, false');
  });

  it('should reject an empty Secure setting', () => {
    expect(() => startWithEnvironment({ REFRESH_TOKEN_COOKIE_SECURE: '' })).toThrow('REFRESH_TOKEN_COOKIE_SECURE must be one of: true, false');
  });

  it('should reject an invalid SameSite setting', () => {
    expect(() => startWithEnvironment({ REFRESH_TOKEN_COOKIE_SAME_SITE: 'Strict' })).toThrow('REFRESH_TOKEN_COOKIE_SAME_SITE must be one of: lax, strict, none');
  });

  it('should reject an empty SameSite setting', () => {
    expect(() => startWithEnvironment({ REFRESH_TOKEN_COOKIE_SAME_SITE: '' })).toThrow('REFRESH_TOKEN_COOKIE_SAME_SITE must be one of: lax, strict, none');
  });

  it('maps HOSTNAME and BUILD_NUMBER to the logger configuration', () => {
    const startServer = startWithEnvironment({ HOSTNAME: 'accounts', BUILD_NUMBER: '42' });
    expect(startServer).toHaveBeenCalledWith(expect.objectContaining({ logger: expect.objectContaining({ informationSystem: 'accounts', version: '42' }) }));
  });

  it('requires HOSTNAME before starting the server', () => {
    expect(() => startWithEnvironment({ HOSTNAME: undefined })).toThrow('Missing env variables: HOSTNAME.');
  });

  it('rejects malformed ports before starting the server', () => {
    expect(() => startWithEnvironment({ PORT: '3000junk' })).toThrow('Invalid env variables: PORT:');
  });

  it('rejects fractional LDAP timeouts before starting the server', () => {
    expect(() => startWithEnvironment({ LDAP_LOGIN_TIMEOUT: '1.5' })).toThrow('Invalid env variables: LDAP_LOGIN_TIMEOUT:');
  });

  it('rejects invalid optional numeric configuration', () => {
    expect(() => startWithEnvironment({ LDAP_SEARCH_PAGE_LIMIT: '100users' })).toThrow('Invalid env variables: LDAP_SEARCH_PAGE_LIMIT:');
  });

  it('rejects invalid optional booleans', () => {
    expect(() => startWithEnvironment({ LOGGER_ENABLE_CONSOLE_LOG: 'yes' })).toThrow('Invalid env variables: LOGGER_ENABLE_CONSOLE_LOG:');
  });
});
