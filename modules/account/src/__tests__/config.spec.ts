import { getEnvironment } from '../environment';

describe('startup cookie configuration', () => {
  const environment = {
    PORT: '3000',
    LDAP_URL: 'ldap://localhost:389',
    LDAP_BIND_DN: 'cn=admin',
    LDAP_BIND_PASSWORD: 'ldap-password',
    LDAP_SUFFIX: 'dc=example,dc=com',
    LDAP_USERS_BASE_DN: 'cn=users,dc=example,dc=com',
    LDAP_LOGIN_TIMEOUT: '1000',
    LDAP_LOGIN_CONNECTION_TIMEOUT: '1000',
    LDAP_SEARCH_TIMEOUT: '1000',
    LDAP_SEARCH_CONNECTION_TIMEOUT: '1000',
    AUTH_TOKEN_SECRET: 'access-secret',
    AUTH_TOKEN_EXPIRES_IN: '1h',
    REFRESH_TOKEN_SECRET: 'refresh-secret',
    REFRESH_TOKEN_EXPIRES_IN: '1d',
    REFRESH_TOKEN_COOKIE_NAME: 'refreshToken',
    REFRESH_TOKEN_COOKIE_SECURE: 'true',
    HOSTNAME: 'localhost',
    LOGGER_SERVICE_NAME: 'account',
    LOGGER_DIR_NAME: '/tmp',
    ENVIRONMENT: 'test',
  };

  const startWithEnvironment = (overrides: NodeJS.ProcessEnv = {}) => {
    const startServer = jest.fn();
    jest.isolateModules(() => {
      jest.doMock('../environment', () => ({ getEnvironment: () => getEnvironment({ ...environment, ...overrides }) }));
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
});
