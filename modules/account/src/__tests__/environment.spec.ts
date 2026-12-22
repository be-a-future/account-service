import { startupEnvironment } from '../../test/startupEnvironment';
import { readConfig } from '../config';

const reportFor = (overrides: NodeJS.ProcessEnv): string => {
  try {
    readConfig({ ...startupEnvironment, ...overrides });
  } catch (error) {
    if (error instanceof Error) return error.message;
    throw error;
  }
  throw new Error('Expected invalid environment configuration');
};

describe('native environment error reporting', () => {
  it('reports missing values, invalid numbers, and invalid choices together', () => {
    const report = reportFor({ AUTH_TOKEN_SECRET: undefined, PORT: 'bad-port', REFRESH_TOKEN_COOKIE_SECURE: 'yes' });
    expect(report).toContain('Invalid environment configuration');
    expect(report).toContain('Missing or invalid required variables:');
    expect(report).toContain('Validation errors:');
    expect(report).toContain('AUTH_TOKEN_SECRET');
    expect(report).toContain('PORT');
    expect(report).toContain('REFRESH_TOKEN_COOKIE_SECURE');
  });

  it('includes required integer bounds in the error report', () => {
    const report = reportFor({ LDAP_LOGIN_TIMEOUT: '0' });
    expect(report).toContain('LDAP_LOGIN_TIMEOUT');
    expect(report).toContain('min: 1');
    expect(report).toContain('max: 2147483647');
  });

  it('reports invalid optional SameSite values instead of silently using the default', () => {
    const report = reportFor({ REFRESH_TOKEN_COOKIE_SAME_SITE: 'invalid' });
    expect(report).toContain('REFRESH_TOKEN_COOKIE_SAME_SITE');
    expect(report).toContain('["lax","strict","none"]');
  });

  it('does not expose raw environment values in the error report', () => {
    const report = reportFor({ PORT: 'private-invalid-value', LDAP_BIND_PASSWORD: 'private-bind-password' });
    expect(report).toContain('PORT');
    expect(report).not.toContain('private-invalid-value');
    expect(report).not.toContain('private-bind-password');
  });
});
