import { getEnvironmentVariables } from '@bafx/env-setup';
import { pipe } from '@bafx/utils';
import { IConfig } from './interfaces';
import { pipeCond, toList } from './utils';
import { MAX_TIMER_MS, validateApplicationConfig } from './validation';

export const readConfig = (environmentData?: NodeJS.ProcessEnv): IConfig => {
  const env = getEnvironmentVariables(environmentData);

  const config: IConfig = {
    port: env.integerRequired('PORT', { min: 0, max: 65535 }),
    usersAllowList: pipeCond(env.string('USERS_ALLOW_LIST'), toList),
    groupsAllowList: pipeCond(env.string('GROUPS_ALLOW_LIST'), toList),
    ldap: {
      serverUrl: pipe(env.stringRequired('LDAP_URL'), toList),
      bindDN: env.stringRequired('LDAP_BIND_DN'),
      bindPassword: env.stringRequired('LDAP_BIND_PASSWORD'),
      suffix: env.stringRequired('LDAP_SUFFIX'),
      usersBaseDN: env.stringRequired('LDAP_USERS_BASE_DN'),
      loginTimeout: env.integerRequired('LDAP_LOGIN_TIMEOUT', { min: 1, max: MAX_TIMER_MS }),
      loginConnectionTimeout: env.integerRequired('LDAP_LOGIN_CONNECTION_TIMEOUT', { min: 1, max: MAX_TIMER_MS }),
      searchTimeout: env.integerRequired('LDAP_SEARCH_TIMEOUT', { min: 1, max: MAX_TIMER_MS }),
      searchConnectionTimeout: env.integerRequired('LDAP_SEARCH_CONNECTION_TIMEOUT', { min: 1, max: MAX_TIMER_MS }),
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

  const errorReport = env.getErrorReport();
  if (errorReport) {
    console.error(errorReport);
    process.exit(1);
  }

  validateApplicationConfig(config);
  return config;
};
