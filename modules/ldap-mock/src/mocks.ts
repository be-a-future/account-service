import { loggerMocked } from '@falsy/logger';
import { IServerConfig, IUser } from './interfaces';

export const user: IUser = {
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

const arya: IUser = {
  password: 'password',
  username: 'arya',
  mail: 'arya@email',
  telephoneNumber: '123456789',
  givenName: 'arya',
  sn: 'Stark',
  displayName: 'STARK Arya',
  memberOf: ['CN=Audit,CN=Groups,DC=example,DC=com'],
  userPrincipalName: 'arya@example.com',
  distinguishedName: 'CN=Arya Stark, CN=Users, DC=example, DC=com',
};

const tyrion: IUser = {
  password: 'password',
  username: 'tyrion',
  mail: 'tyrtion@email',
  telephoneNumber: '123456789',
  givenName: 'Tyrion',
  sn: 'Lannister',
  displayName: 'LANNISTER Tyrion',
  memberOf: ['CN=Audit,CN=Groups,DC=example,DC=com'],
  userPrincipalName: 'tyrion@example.com',
  distinguishedName: 'CN=Tyrion Lannister, CN=Users, DC=example, DC=com',
};

export const ldapMockUsers: IUser[] = [user, arya, tyrion];

export const serverConfigMock: IServerConfig = {
  port: 1234,
  suffix: 'DC=example, DC=com',
  usersBaseDN: 'CN=Users,DC=example,DC=com',
  bindDN: 'CN=Administrator,CN=Users,DC=example,DC=com',
  bindPassword: 'ldap-password',
  logger: loggerMocked,
  ldapUsers: JSON.stringify(ldapMockUsers),
};
