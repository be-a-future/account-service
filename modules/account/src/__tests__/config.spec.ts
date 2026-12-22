import { configErrorReport } from '../../test/configErrorReport';
import { startupEnvironment } from '../../test/startupEnvironment';
import { readConfig } from '../config';

describe('startup configuration', () => {
  const readWithEnvironment = (overrides: NodeJS.ProcessEnv = {}) => readConfig({ ...startupEnvironment, ...overrides });

  it('should reject cross-site cookies without HTTPS before starting the server', () => {
    expect(() => readWithEnvironment({ REFRESH_TOKEN_COOKIE_SAME_SITE: 'none', REFRESH_TOKEN_COOKIE_SECURE: 'false' })).toThrow('SameSite=None require Secure=true');
  });

  it('should accept cross-site cookies with HTTPS', () => {
    const configuration = readWithEnvironment({ REFRESH_TOKEN_COOKIE_SAME_SITE: 'none' });
    expect(configuration).toEqual(expect.objectContaining({ refreshToken: expect.objectContaining({ cookieSameSite: 'none', cookieSecure: true }) }));
  });

  it('should default SameSite to lax and accept explicitly configured HTTP cookies', () => {
    const configuration = readWithEnvironment({ REFRESH_TOKEN_COOKIE_SECURE: 'false' });
    expect(configuration).toEqual(expect.objectContaining({ refreshToken: expect.objectContaining({ cookieSameSite: 'lax', cookieSecure: false }) }));
  });

  it('should reject a missing Secure setting before starting the server', () => {
    expect(configErrorReport({ REFRESH_TOKEN_COOKIE_SECURE: undefined })).toContain('REFRESH_TOKEN_COOKIE_SECURE');
  });

  it('should allow refresh tokens to remain disabled without cookie settings', () => {
    const configuration = readWithEnvironment({ REFRESH_TOKEN_SECRET: undefined, REFRESH_TOKEN_COOKIE_SECURE: undefined });
    expect(configuration).toEqual(expect.objectContaining({ refreshToken: undefined }));
  });

  it('should accept strict same-site cookies', () => {
    const configuration = readWithEnvironment({ REFRESH_TOKEN_COOKIE_SAME_SITE: 'strict' });
    expect(configuration).toEqual(expect.objectContaining({ refreshToken: expect.objectContaining({ cookieSameSite: 'strict', cookieSecure: true }) }));
  });

  it('should reject an invalid Secure setting', () => {
    expect(configErrorReport({ REFRESH_TOKEN_COOKIE_SECURE: 'yes' })).toContain('REFRESH_TOKEN_COOKIE_SECURE');
  });

  it('should reject an empty Secure setting', () => {
    expect(configErrorReport({ REFRESH_TOKEN_COOKIE_SECURE: '' })).toContain('REFRESH_TOKEN_COOKIE_SECURE');
  });

  it('should reject an invalid SameSite setting', () => {
    expect(configErrorReport({ REFRESH_TOKEN_COOKIE_SAME_SITE: 'Strict' })).toContain('REFRESH_TOKEN_COOKIE_SAME_SITE');
  });

  it('should reject an empty SameSite setting', () => {
    expect(configErrorReport({ REFRESH_TOKEN_COOKIE_SAME_SITE: '' })).toContain('REFRESH_TOKEN_COOKIE_SAME_SITE');
  });

  it('maps HOSTNAME and BUILD_NUMBER to the logger configuration', () => {
    const configuration = readWithEnvironment({ HOSTNAME: 'accounts', BUILD_NUMBER: '42' });
    expect(configuration).toEqual(expect.objectContaining({ logger: expect.objectContaining({ informationSystem: 'accounts', version: '42' }) }));
  });

  it('requires HOSTNAME before starting the server', () => {
    expect(configErrorReport({ HOSTNAME: undefined })).toContain('HOSTNAME');
  });

  it('rejects malformed ports before starting the server', () => {
    expect(configErrorReport({ PORT: '3000junk' })).toContain('PORT');
  });

  it('rejects fractional LDAP timeouts before starting the server', () => {
    expect(configErrorReport({ LDAP_LOGIN_TIMEOUT: '1.5' })).toContain('LDAP_LOGIN_TIMEOUT');
  });

  it('rejects invalid optional numeric configuration', () => {
    expect(configErrorReport({ LDAP_SEARCH_PAGE_LIMIT: '100users' })).toContain('LDAP_SEARCH_PAGE_LIMIT');
  });

  it('rejects invalid optional booleans', () => {
    expect(configErrorReport({ LOGGER_ENABLE_CONSOLE_LOG: 'yes' })).toContain('LOGGER_ENABLE_CONSOLE_LOG');
  });

  it('rejects a disabled LDAP login timeout', () => {
    expect(configErrorReport({ LDAP_LOGIN_TIMEOUT: '0' })).toContain('LDAP_LOGIN_TIMEOUT');
  });

  it('rejects a negative LDAP login connection timeout', () => {
    expect(configErrorReport({ LDAP_LOGIN_CONNECTION_TIMEOUT: '-1' })).toContain('LDAP_LOGIN_CONNECTION_TIMEOUT');
  });

  it('rejects LDAP search timeouts that overflow Node timers', () => {
    expect(configErrorReport({ LDAP_SEARCH_TIMEOUT: '2147483648' })).toContain('LDAP_SEARCH_TIMEOUT');
  });

  it('rejects a disabled LDAP search connection timeout', () => {
    expect(configErrorReport({ LDAP_SEARCH_CONNECTION_TIMEOUT: '0' })).toContain('LDAP_SEARCH_CONNECTION_TIMEOUT');
  });

  it('rejects invalid access-token durations', () => {
    expect(() => readWithEnvironment({ AUTH_TOKEN_EXPIRES_IN: 'forever' })).toThrow('AUTH_TOKEN_EXPIRES_IN');
  });

  it('rejects expired refresh-token durations', () => {
    expect(() => readWithEnvironment({ REFRESH_TOKEN_EXPIRES_IN: '-1d' })).toThrow('REFRESH_TOKEN_EXPIRES_IN');
  });

  it('rejects durations that expire before the next JWT second', () => {
    expect(() => readWithEnvironment({ AUTH_TOKEN_EXPIRES_IN: '500ms' })).toThrow('AUTH_TOKEN_EXPIRES_IN');
  });

  it('rejects refresh-token durations that overflow cookie dates', () => {
    expect(() => readWithEnvironment({ REFRESH_TOKEN_EXPIRES_IN: '99999999999999999y' })).toThrow('REFRESH_TOKEN_EXPIRES_IN');
  });

  it('accepts valid minimum durations and an ephemeral HTTP port', () => {
    expect(readWithEnvironment({ PORT: '0', AUTH_TOKEN_EXPIRES_IN: '1s', REFRESH_TOKEN_EXPIRES_IN: '30d' })).toMatchObject({
      port: 0,
      authToken: { expiresIn: '1s' },
      refreshToken: { expiresIn: '30d' },
    });
  });

  it('rejects an out-of-range HTTP port', () => {
    expect(configErrorReport({ PORT: '65536' })).toContain('PORT');
  });

  it('keeps cookie Secure choices strict despite the broader boolean parser', () => {
    expect(configErrorReport({ REFRESH_TOKEN_COOKIE_SECURE: 'TRUE' })).toContain('REFRESH_TOKEN_COOKIE_SECURE');
  });
});
