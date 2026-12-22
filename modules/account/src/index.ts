import { pipe } from '@bafx/utils';
import { getEnvironment } from './environment';
import { IConfig } from './interfaces';
import server from './server';
import { pipeCond, toList } from './utils';

if (process.env.NODE_ENV === 'development') {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const dotenv = require('dotenv');
  const result = dotenv.config();
  if (result.error) {
    console.error('dotenv error');
  }

  console.info('running in DEV environment');
}

const env = getEnvironment();

const config: IConfig = {
  port: env.integerRequired('PORT'),
  usersAllowList: pipeCond(env.string('USERS_ALLOW_LIST'), toList),
  groupsAllowList: pipeCond(env.string('GROUPS_ALLOW_LIST'), toList),
  ldap: {
    serverUrl: pipe(env.stringRequired('LDAP_URL'), toList),
    bindDN: env.stringRequired('LDAP_BIND_DN'),
    bindPassword: env.stringRequired('LDAP_BIND_PASSWORD'),
    suffix: env.stringRequired('LDAP_SUFFIX'),
    usersBaseDN: env.stringRequired('LDAP_USERS_BASE_DN'),
    loginTimeout: env.integerRequired('LDAP_LOGIN_TIMEOUT'),
    loginConnectionTimeout: env.integerRequired('LDAP_LOGIN_CONNECTION_TIMEOUT'),
    searchTimeout: env.integerRequired('LDAP_SEARCH_TIMEOUT'),
    searchConnectionTimeout: env.integerRequired('LDAP_SEARCH_CONNECTION_TIMEOUT'),
    searchPageSize: env.integer('LDAP_SEARCH_PAGE_LIMIT'),
  },
  authToken: {
    secret: env.stringRequired('AUTH_TOKEN_SECRET'),
    expiresIn: env.stringRequired('AUTH_TOKEN_EXPIRES_IN'),
  },
  refreshToken:
    env.string('REFRESH_TOKEN_COOKIE_NAME') && env.string('REFRESH_TOKEN_SECRET') && env.string('REFRESH_TOKEN_EXPIRES_IN')
      ? {
          cookieName: env.stringRequired('REFRESH_TOKEN_COOKIE_NAME'),
          secret: env.stringRequired('REFRESH_TOKEN_SECRET'),
          expiresIn: env.stringRequired('REFRESH_TOKEN_EXPIRES_IN'),
          cookieSameSite: env.string('REFRESH_TOKEN_COOKIE_SAME_SITE', { oneOf: ['lax', 'strict', 'none'] }) ?? 'lax',
          cookieSecure: env.stringRequired('REFRESH_TOKEN_COOKIE_SECURE', { oneOf: ['true', 'false'] }) === 'true',
        }
      : undefined,
  admin: {
    username: env.string('ADMIN_USER'),
    password: env.string('ADMIN_PASSWORD'),
  },
  logger: {
    informationSystem: env.stringRequired('HOSTNAME'),
    serviceName: env.stringRequired('LOGGER_SERVICE_NAME'),
    directory: env.stringRequired('LOGGER_DIR_NAME'),
    syslogServer: env.string('LOGGER_SYSLOG_SERVER'),
    syslogPort: env.integer('LOGGER_SYSLOG_PORT'),
    level: env.string('LOGGER_LOG_LEVEL'),
    version: env.string('BUILD_NUMBER'),
    environment: env.stringRequired('ENVIRONMENT'),
    fileName: env.string('LOGGER_FILE_NAME'),
    enableConsoleLog: env.boolean('LOGGER_ENABLE_CONSOLE_LOG'),
  },
  anonymizeLogs: env.boolean('ANONYMIZE_LOGS'),
  allowedOriginsList: pipeCond(env.string('ALLOWED_ORIGIN_LIST'), toList),
};

const { required, validationErrors } = env.getErrors();
if (validationErrors.length) {
  throw new Error(`Invalid env variables: ${validationErrors.map(({ key, message }) => `${key}: ${message}`).join(', ')}.`);
}
if (required.length) {
  throw new Error(`Missing env variables: ${required.join(', ')}.`);
}

if (config.refreshToken?.cookieSameSite === 'none' && !config.refreshToken.cookieSecure) {
  throw new Error('Refresh-token cookies with SameSite=None require Secure=true');
}

server(config);
