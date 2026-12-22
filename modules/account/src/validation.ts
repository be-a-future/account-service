import { SignOptions } from 'jsonwebtoken';
import ms from 'ms';
import { IConfig } from './interfaces';

export const MAX_TIMER_MS = 2147483647; // Node.js’s maximum timer delay

export const tokenExpiration = (value: string, setting = 'Token expiration'): NonNullable<SignOptions['expiresIn']> => {
  const duration = typeof value === 'string' && value.trim() ? ms(value) : undefined;
  if (typeof duration !== 'number' || !Number.isFinite(duration) || duration < 1000 || !Number.isFinite(new Date(Date.now() + duration).getTime())) {
    throw new Error(`${setting} must be a valid duration of at least one second`);
  }
  return value as NonNullable<SignOptions['expiresIn']>;
};

// Environment parsing already enforces these bounds; direct server callers also need them.
export const validateNumericConfig = (config: IConfig): void => {
  if (!Number.isInteger(config.port) || config.port < 0 || config.port > 65535) {
    throw new Error('PORT must be an integer between 0 and 65535');
  }

  const timeouts = [
    ['LDAP_LOGIN_TIMEOUT', config.ldap.loginTimeout],
    ['LDAP_LOGIN_CONNECTION_TIMEOUT', config.ldap.loginConnectionTimeout],
    ['LDAP_SEARCH_TIMEOUT', config.ldap.searchTimeout],
    ['LDAP_SEARCH_CONNECTION_TIMEOUT', config.ldap.searchConnectionTimeout],
  ] as const;
  for (const [name, value] of timeouts) {
    if (value !== undefined && (!Number.isInteger(value) || value <= 0 || value > MAX_TIMER_MS)) {
      throw new Error(`${name} must be an integer between 1 and ${MAX_TIMER_MS} milliseconds`);
    }
  }
};

export const validateApplicationConfig = (config: IConfig): void => {
  tokenExpiration(config.authToken.expiresIn, 'AUTH_TOKEN_EXPIRES_IN');
  if (config.refreshToken) {
    tokenExpiration(config.refreshToken.expiresIn, 'REFRESH_TOKEN_EXPIRES_IN');
    if (config.refreshToken.cookieSameSite === 'none' && !config.refreshToken.cookieSecure) {
      throw new Error('Refresh-token cookies with SameSite=None require Secure=true');
    }
  }
};
