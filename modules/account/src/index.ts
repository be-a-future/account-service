import { getEnvironmentVariables } from 'environment-setup';
import { Optional, pipe } from 'fputils';
import { IConfig, IRefreshTokenConfig } from './interfaces';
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

const env = getEnvironmentVariables();

const getRefreshTokenConfig = (): Optional<IRefreshTokenConfig> => {
  const cookieName = env.string('REFRESH_TOKEN_COOKIE_NAME');
  const secret = env.string('REFRESH_TOKEN_SECRET');
  const expiresIn = env.string('REFRESH_TOKEN_EXPIRES_IN');
  if (cookieName && secret && expiresIn) {
    return { cookieName, secret, expiresIn };
  }
  return undefined;
};

const config: IConfig = {
  port: env.numberRequired('PORT'),
  usersAllowList: pipeCond(env.string('USERS_ALLOW_LIST'), toList),
  groupsAllowList: pipeCond(env.string('GROUPS_ALLOW_LIST'), toList),
  ldap: {
    serverUrl: pipe(env.stringRequired('LDAP_URL'), toList),
    bindDN: env.stringRequired('LDAP_BIND_DN'),
    bindPassword: env.stringRequired('LDAP_BIND_PASSWORD'),
    suffix: env.stringRequired('LDAP_SUFFIX'),
    usersBaseDN: env.stringRequired('LDAP_USERS_BASE_DN'),
    loginTimeout: env.numberRequired('LDAP_LOGIN_TIMEOUT'),
    loginConnectionTimeout: env.numberRequired('LDAP_LOGIN_CONNECTION_TIMEOUT'),
    searchTimeout: env.numberRequired('LDAP_SEARCH_TIMEOUT'),
    searchConnectionTimeout: env.numberRequired('LDAP_SEARCH_CONNECTION_TIMEOUT'),
    searchPageSize: env.number('LDAP_SEARCH_PAGE_LIMIT'),
  },
  authToken: {
    secret: env.stringRequired('AUTH_TOKEN_SECRET'),
    expiresIn: env.stringRequired('AUTH_TOKEN_EXPIRES_IN'),
  },
  refreshToken: getRefreshTokenConfig(),
  admin: {
    username: env.string('ADMIN_USER'),
    password: env.string('ADMIN_PASSWORD'),
  },
  logger: {
    hostname: env.stringRequired('HOSTNAME'),
    serviceName: env.stringRequired('LOGGER_SERVICE_NAME'),
    directory: env.stringRequired('LOGGER_DIR_NAME'),
    syslogServer: env.string('LOGGER_SYSLOG_SERVER'),
    syslogPort: env.number('LOGGER_SYSLOG_PORT'),
    level: env.string('LOGGER_LOG_LEVEL'),
    buildVersion: env.string('BUILD_NUMBER'),
    environment: env.stringRequired('ENVIRONMENT'),
    fileName: env.string('LOGGER_FILE_NAME'),
    enableConsoleLog: env.boolean('LOGGER_ENABLE_CONSOLE_LOG'),
  },
  anonymizeLogs: env.boolean('ANONYMIZE_LOGS'),
  allowedOriginsList: pipeCond(env.string('ALLOWED_ORIGIN_LIST'), toList),
};

if (env.getMissing().length) {
  throw new Error(`Missing env variables: ${env.getMissing().join(', ')}.`);
}

server(config);
