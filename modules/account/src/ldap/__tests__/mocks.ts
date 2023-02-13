import { loggerMocked } from '@falsy/logger';
import { IServerConfig } from 'ldap-mock';
import { ILdapOptions } from '../../interfaces';
import { ILdapSDKConfig } from '../interfaces';

export const user = {
  password: 'password',
  username: 'user',
  mail: 'joe@email',
  telephoneNumber: '123456789',
  givenName: 'John',
  sn: 'Snow',
  displayName: 'SNOW John',
  memberOf: ['CN=Admins,CN=Groups,DC=example,DC=com', 'CN=Audit,CN=Groups,DC=example,DC=com'],
  userPrincipalName: 'user@example.com',
  distinguishedName: 'CN=John Snow, CN=Users, DC=example, DC=com',
};

export const optionsMock: ILdapOptions = {
  filter: '(&(objectCategory=person)(objectClass=user)(sAMAccountName=?))',
  scope: 'sub',
  attributes: ['distinguishedName', 'memberOf', 'givenName', 'sn', 'mail', 'telephoneNumber', 'userPrincipalName'],
};

export const clientMockSettings: ILdapSDKConfig = {
  serverUrl: 'ldap://0.0.0.0:1234',
  suffix: 'DC=example, DC=com',
  usersBaseDN: 'CN=Users,DC=example,DC=com',
  bindDN: 'CN=Administrator,CN=Users,DC=example,DC=com',
  bindPassword: 'ldap-password',
  searchTimeout: 2000,
  searchConnectionTimeout: 3000,
  searchPageSize: 100,
  loginTimeout: 1000,
  loginConnectionTimeout: 2000,
};

export const serverConfigMock: IServerConfig = {
  port: 1234,
  suffix: 'DC=example, DC=com',
  usersBaseDN: 'CN=Users,DC=example,DC=com',
  bindDN: 'CN=Administrator,CN=Users,DC=example,DC=com',
  bindPassword: 'ldap-password',
  logger: loggerMocked,
  ldapUsers: JSON.stringify([user]),
};
