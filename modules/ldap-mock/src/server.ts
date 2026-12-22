import { getEnvironmentVariables } from 'environment-setup';
import { getLogger } from '@bafx/logger';
import activeDirectoryServer from './activeDirectoryServer';
import { IServerConfig } from './interfaces';
import { ldapMockUsers } from "./mocks";

if (process.env.NODE_ENV === 'development') {
  process.env.LDAP_SUFFIX = 'DC=example, DC=com';
  process.env.LDAP_BIND_DN = 'CN=Administrator,CN=Users,DC=example,DC=com';
  process.env.LDAP_BIND_PASSWORD = 'admin';
  process.env.LDAP_USERS_BASE_DN = 'CN=Users,DC=example,DC=com';
  process.env.LDAP_USERS = JSON.stringify(ldapMockUsers);
  process.env.LDAP_PORT = '389';
  process.env.ENVIRONMENT = 'development';
  process.env.HOSTNAME = 'localhost'
  process.env.LOGGER_SERVICE_NAME = 'ldap-mock'
}

const env = getEnvironmentVariables();

const config: IServerConfig = {
  port: env.numberRequired('LDAP_PORT'),
  suffix: env.stringRequired('LDAP_SUFFIX'),
  bindDN: env.stringRequired('LDAP_BIND_DN'),
  bindPassword: env.stringRequired('LDAP_BIND_PASSWORD'),
  usersBaseDN: env.stringRequired('LDAP_USERS_BASE_DN'),
  logger: getLogger({
    environment: env.stringRequired('ENVIRONMENT'),
    informationSystem: env.stringRequired('HOSTNAME'),
    serviceName: env.stringRequired('LOGGER_SERVICE_NAME'),
    directory: env.stringRequired('LOGGER_DIR_NAME'),
    syslogServer: env.string('LOGGER_SYSLOG_SERVER'),
    syslogPort: env.number('LOGGER_SYSLOG_PORT'),
    level: env.string('LOGGER_LOG_LEVEL'),
    version: env.string('BUILD_NUMBER'),
    fileName: env.string('LOGGER_FILE_NAME'),
    enableConsoleLog: env.boolean('ENABLE_CONSOLE_LOG'),
  }),
  ldapUsers: env.string('LDAP_USERS'),
  usersConfigFile: env.string('USERS_CONFIG_FILE'),
};

if (env.getMissing().length) {
  throw new Error(`Missing env variables: ${env.getMissing().join(', ')}.`);
}

const server = activeDirectoryServer(config);

server.listen(config.port, () => {
  console.log('info', 'LDAP mock server up at:', server.url);
});
